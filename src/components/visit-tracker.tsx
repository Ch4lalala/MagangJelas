"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { pageName, setTrackedPage, track } from "@/lib/track";

const loginResults = {
  akun: "akun baru",
  simpan: "lowongan disimpan",
  lamar: "ditandai melamar",
} as const;
// Halaman isi nama tidak dicatat, jadi hasilnya menunggu halaman sesudahnya
const waiting = new Set<string>();

export function VisitTracker({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();

  useEffect(() => {
    setTrackedPage(isAdmin ? null : path);
    track("$pageview");

    // Ditulis /masuk/selesai
    const [, results] = location.hash.match(/^#baru=([a-z,]+)$/) ?? [];
    if (results) {
      for (const key of results.split(",")) waiting.add(key);
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (pageName(path)) {
      for (const [key, name] of Object.entries(loginResults)) {
        if (waiting.delete(key)) track(name);
      }
    }
    return () => setTrackedPage(null);
  }, [path, isAdmin]);

  return null;
}
