import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser, isGoogleReady } from "@/lib/auth";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { LoginCard } from "./login-card";
import { readGoogleQuery } from "./login-cookies";
import { LoginOptions } from "./login-form";

export const metadata: Metadata = { title: "Masuk atau daftar" };

export default async function LoginPage({ searchParams }: PageProps<"/masuk">) {
  const params = await searchParams;

  // Google kadang mengirim jawabannya dua kali. Yang kedua ditolak dan
  // kehilangan tujuannya, padahal yang pertama sudah berhasil
  if (params.error !== undefined && (await getUser())) {
    const sent = new URLSearchParams(await readGoogleQuery());
    const target = readLoginTarget({ ...Object.fromEntries(sent), ...params });
    redirect(`/masuk/selesai${loginQuery(target)}`);
  }

  return (
    <LoginCard
      title="Masuk atau daftar"
      text="Untuk menyimpan lowongan, memantau lamaran, dan membuat alert. Belum punya akun? Akunmu dibuat otomatis saat pertama kali masuk."
    >
      <LoginOptions
        query={loginQuery(readLoginTarget(params))}
        hasGoogle={isGoogleReady}
        googleFailed={params.error !== undefined}
      />
    </LoginCard>
  );
}
