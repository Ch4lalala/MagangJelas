import { IconLinkOff } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { readTypedEmail } from "../login-cookies";
import { NewLinkForm } from "../login-form";

export const metadata: Metadata = { title: "Tautan masuk sudah tidak berlaku" };

export default async function ExpiredLinkPage({
  searchParams,
}: PageProps<"/masuk/tautan-kedaluwarsa">) {
  const query = loginQuery(readLoginTarget(await searchParams));
  const email = await readTypedEmail();

  return (
    <div className="mb-6 w-full max-w-[640px] wrap-anywhere">
      <EmptyState
        titleAs="h1"
        icon={<IconLinkOff size={30} aria-hidden className="text-stone-dark" />}
        title="Tautan masuk sudah tidak berlaku"
        text={`Tautan hanya bisa dipakai sekali dan berlaku 15 menit.${email ? ` Kami bisa kirim yang baru ke ${email}.` : ""}`}
      >
        {email ? (
          <NewLinkForm email={email} query={query} />
        ) : (
          <Link
            href={`/masuk${query}`}
            className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
          >
            Kirim tautan baru
          </Link>
        )}
      </EmptyState>
    </div>
  );
}
