import { IconLock } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { loginQuery, readLoginTarget } from "@/lib/login-target";

export const metadata: Metadata = { title: "Kamu perlu masuk lagi" };

export default async function LoginAgainPage({
  searchParams,
}: PageProps<"/masuk/perlu-masuk-lagi">) {
  const query = loginQuery(readLoginTarget(await searchParams));

  return (
    <div className="mb-6 w-full max-w-[640px]">
      <EmptyState
        titleAs="h1"
        icon={<IconLock size={30} aria-hidden className="text-stone-dark" />}
        title="Kamu perlu masuk lagi"
        text="Akunmu keluar otomatis karena lama tidak dibuka. Datamu masih tersimpan."
      >
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
          >
            Lihat lowongan
          </Link>
          <Link
            href={`/masuk${query}`}
            className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
          >
            Masuk
          </Link>
        </div>
      </EmptyState>
    </div>
  );
}
