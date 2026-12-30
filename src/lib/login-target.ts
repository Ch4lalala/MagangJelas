import { z } from "zod";

function isOwnPath(path: string) {
  const url = URL.parse(path, "http://localhost");
  // "//situs" dan "/\situs" dibaca browser sebagai alamat situs lain
  return (
    path.startsWith("/") &&
    url?.origin === "http://localhost" &&
    !url.pathname.startsWith("//")
  );
}

const slug = z
  .string()
  .regex(/^[a-z0-9-]{1,200}$/)
  .optional()
  .catch(undefined);

const loginTarget = z.object({
  simpan: slug,
  lamar: slug,
  kembali: z.string().max(1000).refine(isOwnPath).optional().catch(undefined),
});

// Tujuan setelah masuk ikut di alamatnya, supaya tetap ada walaupun tautan di
// email dibuka dari browser lain
export const readLoginTarget = (
  params: Record<string, string | string[] | undefined>,
) => loginTarget.parse(params);

export function loginQuery(target: ReturnType<typeof readLoginTarget>) {
  const params = new URLSearchParams(
    Object.entries(target).filter(([, value]) => value) as [string, string][],
  );
  return params.size > 0 ? `?${params}` : "";
}
