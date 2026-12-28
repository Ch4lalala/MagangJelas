"use client";

import { IconAlertTriangle } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Logo } from "@/components/logo";

export default function ServerErrorPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <title>Ada yang rusak di pihak kami | MagangJelas</title>
      <header className="flex h-20 items-center px-4 lg:pl-7">
        <Logo />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-20">
        <div className="w-full max-w-[640px]">
          <EmptyState
            titleAs="h1"
            icon={
              <IconAlertTriangle
                size={30}
                aria-hidden
                className="text-stone-dark"
              />
            }
            title="Ada yang rusak di pihak kami"
            text="Bukan salahmu. Coba muat ulang. Kalau masih begini, coba lagi beberapa menit lagi."
          >
            <div className="flex flex-wrap justify-center gap-3">
              {/* Bukan <Link>, karena aplikasi yang rusak perlu dimuat dari awal */}
              <a
                href="/"
                className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
              >
                Ke halaman lowongan
              </a>
              <button
                type="button"
                onClick={() => location.reload()}
                className="h-12 cursor-pointer rounded-control bg-ink px-5 font-bold text-panel"
              >
                Muat ulang
              </button>
            </div>
            <p className="text-ink-muted text-small">Kode 500</p>
          </EmptyState>
        </div>
      </main>
    </div>
  );
}
