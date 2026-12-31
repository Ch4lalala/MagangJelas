"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { skeletonOf } from "./page-skeleton";

export type NavigationStart = {
  url: string;
  type: "push" | "replace" | "traverse";
};

// Tidak memakai loading.tsx: isinya baru datang lewat JavaScript, dan lowongan
// yang tidak ada dijawab 200, bukan 404
export function PageArea({
  isLoggedIn,
  children,
}: {
  isLoggedIn: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const here = `${path}?${useSearchParams()}`;
  const [loadingPath, setLoadingPath] = useState<string>();

  useEffect(() => {
    const { documentElement } = document;
    const delay = Number(
      getComputedStyle(documentElement).getPropertyValue("--skeleton-delay"),
    );
    let timer: ReturnType<typeof setTimeout>;

    function start(event: Event) {
      const { url, type } = (event as CustomEvent<NavigationStart>).detail;
      const { pathname, searchParams } = new URL(url, location.href);
      clearTimeout(timer);
      if (`${pathname}?${searchParams}` === here) setLoadingPath(undefined);
      // Saat kembali ke halaman lain, browser memulihkan posisi gulirnya sendiri
      else if (type !== "traverse" || pathname === path) {
        timer = setTimeout(() => {
          if (pathname !== path && skeletonOf(pathname, isLoggedIn)) {
            window.scrollTo(0, 0);
          }
          setLoadingPath(pathname);
        }, delay);
      }
    }

    window.addEventListener("navigation-start", start);
    return () => {
      window.removeEventListener("navigation-start", start);
      clearTimeout(timer);
      setLoadingPath(undefined);
    };
  }, [here, path, isLoggedIn]);

  const skeleton =
    loadingPath && loadingPath !== path && skeletonOf(loadingPath, isLoggedIn);

  return (
    <>
      <div
        className="contents"
        hidden={Boolean(skeleton)}
        data-loading={loadingPath === path || undefined}
      >
        {children}
      </div>
      {skeleton}
    </>
  );
}
