import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { LoginCard } from "../login-card";
import { readTypedEmail } from "../login-cookies";
import { ResendForm } from "../login-form";

export const metadata: Metadata = { title: "Cek emailmu" };

export default async function CheckEmailPage({
  searchParams,
}: PageProps<"/masuk/cek-email">) {
  const query = loginQuery(readLoginTarget(await searchParams));
  const email = await readTypedEmail();
  if (!email) redirect(`/masuk${query}`);

  return (
    <LoginCard
      title="Buka emailmu untuk lanjut"
      text={`Tautannya sudah dikirim ke ${email} dan berlaku 15 menit. Buka dari perangkat ini supaya langsung masuk.`}
    >
      <p>Belum masuk? Cek folder spam, atau kirim ulang setelah 30 detik.</p>
      <div className="flex flex-col gap-2">
        <ResendForm email={email} query={query} />
        <Link
          href={`/masuk${query}`}
          className="flex h-12 items-center justify-center rounded-control border-[1.5px] border-ink font-bold"
        >
          Ganti email
        </Link>
      </div>
    </LoginCard>
  );
}
