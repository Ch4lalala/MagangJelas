"use client";

import { useState } from "react";

export function CopyAddress({ address }: { address: string }) {
  const [label, setLabel] = useState("Salin alamat");

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setLabel("Alamat tersalin");
    } catch {
      setLabel("Gagal, salin manual");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="-my-3 cursor-pointer py-3 font-bold underline"
    >
      <span aria-live="polite">{label}</span>
    </button>
  );
}
