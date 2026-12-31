"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { type NextPage, pageSkeleton } from "./page-skeleton";

export type NavigationStart = {
  url: string;
  type: "push" | "replace" | "traverse";
};

// Tidak memakai loading.tsx: isinya baru datang lewat JavaScript, dan lowongan
// yang tidak ada dijawab 200, bukan 404
export function PageArea({
  account,
  invite,
  children,
}: {
  account?: string;
  invite: ReactNode;
  children: ReactNode;
}) {
  const path = usePathname();
  const here = `${path}?${useSearchParams()}`;
  const [next, setNext] = useState<NextPage>();

  useEffect(() => {
    const delay = Number(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--skeleton-delay",
      ),
    );
    let timer: ReturnType<typeof setTimeout>;

    function start(event: Event) {
      const { url, type } = (event as CustomEvent<NavigationStart>).detail;
      const { pathname, searchParams } = new URL(url, location.href);
      clearTimeout(timer);
      if (`${pathname}?${searchParams}` === here) setNext(undefined);
      // Saat kembali ke halaman lain, browser memulihkan posisi gulirnya sendiri
      else if (type !== "traverse" || pathname === path) {
        timer = setTimeout(() => {
          const link = document.querySelector(`main a[href="${pathname}"]`);
          setNext({ path: pathname, linkText: link?.textContent });
        }, delay);
      }
    }

    window.addEventListener("navigation-start", start);
    return () => {
      window.removeEventListener("navigation-start", start);
      clearTimeout(timer);
      setNext(undefined);
    };
  }, [here, path]);

  const skeleton =
    next && next.path !== path && pageSkeleton(next, account, invite);

  return (
    <>
      {/* Tombol halaman lama di balik kerangka tidak boleh bisa ditekan */}
      <div
        className="contents"
        inert={Boolean(skeleton)}
        data-loading={next?.path === path || undefined}
      >
        {children}
      </div>
      {skeleton}
    </>
  );
}
