import { getLogo } from "@/db/admin";
import { logoTypes } from "@/lib/logo-file";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/logo/[file]">,
) {
  const { file } = await params;
  const type = file.match(/^[0-9a-f]{32}\.(\w+)$/)?.[1];
  const content = type && (await getLogo(`/logo/${file}`));
  if (!content) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": logoTypes[type],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
