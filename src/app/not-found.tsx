import { IconMapOff } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: { absolute: "Halaman ini tidak ada | MagangJelas" },
};

export default function NotFound() {
  return (
    <SiteShell>
      <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
        <EmptyState
          titleAs="h1"
          icon={
            <IconMapOff size={30} aria-hidden className="text-stone-dark" />
          }
          title="Halaman ini tidak ada"
          text="Alamatnya mungkin salah ketik, atau halamannya sudah dihapus."
        >
          <Link
            href="/"
            className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
          >
            Lihat lowongan
          </Link>
          <p className="text-ink-muted text-small">Kode 404</p>
        </EmptyState>
      </main>
    </SiteShell>
  );
}
