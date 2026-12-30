import type { Metadata } from "next";
import { isGoogleReady } from "@/lib/auth";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { LoginCard } from "./login-card";
import { LoginOptions } from "./login-form";

export const metadata: Metadata = { title: "Masuk atau daftar" };

export default async function LoginPage({ searchParams }: PageProps<"/masuk">) {
  const params = await searchParams;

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
