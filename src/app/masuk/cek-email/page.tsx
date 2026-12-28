import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { readTypedEmail } from "../email-cookie";
import { LoginCard } from "../login-card";
import { ResendForm } from "../login-form";

export const metadata: Metadata = { title: "Cek emailmu" };

export default async function CheckEmailPage() {
  const email = await readTypedEmail();
  if (!email) redirect("/masuk");

  return (
    <LoginCard
      title="Buka emailmu untuk lanjut"
      text={`Kalau ${email} terdaftar, tautannya sudah dikirim ke sana dan berlaku 15 menit. Buka dari perangkat ini supaya langsung masuk.`}
    >
      <p>Belum masuk? Cek folder spam, atau kirim ulang setelah 30 detik.</p>
      <div className="flex flex-col gap-2">
        <ResendForm email={email} />
        <Link
          href="/masuk"
          className="flex h-12 items-center justify-center rounded-control border-[1.5px] border-ink font-bold"
        >
          Ganti email
        </Link>
      </div>
    </LoginCard>
  );
}
