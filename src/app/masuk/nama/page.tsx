import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VisitTracker } from "@/components/visit-tracker";
import { getUser } from "@/lib/auth";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { LoginCard } from "../login-card";
import { NameForm } from "../login-form";

export const metadata: Metadata = { title: "Isi nama" };

export default async function NamePage({
  searchParams,
}: PageProps<"/masuk/nama">) {
  const { kembali } = readLoginTarget(await searchParams);
  if (!(await getUser())) redirect(`/masuk${loginQuery({ kembali })}`);

  return (
    <LoginCard title="Akunmu sudah jadi" text="Kami panggil kamu siapa?">
      <VisitTracker />
      <NameForm query={loginQuery({ kembali })} />
    </LoginCard>
  );
}
