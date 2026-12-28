"use client";

import { useEffect } from "react";

export function OfflineSupport() {
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
