"use client";

import { IconX } from "@tabler/icons-react";
import type { ComponentProps, ReactNode } from "react";

export function SidePanel({
  id,
  open,
  title,
  text,
  children,
  ...dialog
}: {
  id: string;
  open: boolean;
  title: string;
  text?: string;
  children: ReactNode;
} & ComponentProps<"dialog">) {
  return (
    <dialog
      id={id}
      open={open}
      // Panel bisa sudah dibuka tombolnya sebelum JavaScript selesai dimuat
      suppressHydrationWarning
      closedby="any"
      {...dialog}
      aria-labelledby={`${id}-title`}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[480px] flex-col gap-6 overflow-y-auto wrap-anywhere bg-panel px-5 py-7 text-ink backdrop:bg-ink/40 open:flex sm:px-8"
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="text-title">
            {title}
          </h2>
          {text && <p className="mt-1.5 text-ink-muted">{text}</p>}
        </div>
        <form method="dialog">
          <button
            type="submit"
            aria-label="Tutup"
            className="-mt-0.5 -mr-0.5 flex size-11 cursor-pointer items-center justify-center rounded-control"
          >
            <IconX size={24} aria-hidden />
          </button>
        </form>
      </div>
      {children}
    </dialog>
  );
}
