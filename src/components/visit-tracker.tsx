"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { pageName, setTrackedPage, track } from "@/lib/track";

// Halaman isi nama tidak dicatat, jadi hasilnya menunggu halaman sesudahnya
const waiting = new Set<string>();
let savedJob = { lowongan: "", posisi: "" };

export function VisitTracker({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();

  useEffect(() => {
    setTrackedPage(isAdmin ? null : path);
    track("$pageview");

    // Ditulis /masuk/selesai
    const [, results, lowongan, posisi] =
      location.hash.match(
        /^#baru=([a-z,]+)(?:&lowongan=([a-z0-9-]+)&posisi=([a-z_,]*))?$/,
      ) ?? [];
    if (results) {
      for (const key of results.split(",")) waiting.add(key);
      if (lowongan) savedJob = { lowongan, posisi };
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (pageName(path)) {
      if (waiting.delete("akun")) track("akun baru");
      if (waiting.delete("simpan")) track("lowongan disimpan", savedJob);
      if (waiting.delete("lamar")) track("ditandai melamar");
    }
    return () => setTrackedPage(null);
  }, [path, isAdmin]);

  return null;
}
