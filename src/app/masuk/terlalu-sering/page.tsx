import { IconHourglass } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Terlalu banyak percobaan masuk" };

export default function TooManyAttemptsPage() {
  return (
    <div className="mb-6 w-full max-w-[640px]">
      <EmptyState
        titleAs="h1"
        icon={
          <IconHourglass size={30} aria-hidden className="text-stone-dark" />
        }
        title="Terlalu banyak percobaan masuk"
        text="Tunggu 15 menit, lalu coba lagi. Lowongan tetap bisa dibaca tanpa masuk."
      >
        <Link
          href="/"
          className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
        >
          Lihat lowongan
        </Link>
        <p className="text-ink-muted text-small">Kode 429</p>
      </EmptyState>
    </div>
  );
}
