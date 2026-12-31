import type { CSSProperties } from "react";

export function Count({ value }: { value: number }) {
  const text = value.toLocaleString("id");
  // Penghitung CSS tidak bisa menulis titik ribuan, jadi angka ribuan langsung tampil
  const isThousands = value > 999;

  return (
    <>
      <span className="sr-only">{text}</span>
      <span
        aria-hidden
        style={{ "--count": value } as CSSProperties}
        className={isThousands ? "" : "count"}
      >
        {isThousands && text}
      </span>
    </>
  );
}
