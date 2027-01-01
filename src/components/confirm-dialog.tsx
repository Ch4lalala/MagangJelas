import { IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";

export function ConfirmDialog({
  id,
  open,
  title,
  action,
  submitText,
  isPending,
  isDanger = false,
  children,
}: {
  id: string;
  open: boolean;
  title: string;
  action: (form: FormData) => void;
  submitText: string;
  isPending: boolean;
  isDanger?: boolean;
  children: ReactNode;
}) {
  return (
    <dialog
      id={id}
      open={open}
      // Bisa sudah dibuka tombolnya sebelum JavaScript selesai dimuat
      suppressHydrationWarning
      closedby="any"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[520px] wrap-anywhere rounded-2xl bg-panel px-5 py-7 text-ink backdrop:bg-ink/40 sm:px-8"
    >
      <form id={`${id}-close`} method="dialog" />
      <form action={action} className="flex flex-col gap-5">
        <div className="flex items-start gap-4">
          <h2 id={`${id}-title`} className="min-w-0 flex-1 text-title">
            {title}
          </h2>
          <button
            type="submit"
            form={`${id}-close`}
            aria-label="Tutup"
            className="-mt-1.5 -mr-0.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control"
          >
            <IconX size={24} aria-hidden />
          </button>
        </div>
        {children}
        <div className="flex gap-3">
          <button
            type="submit"
            form={`${id}-close`}
            className="h-12 flex-1 cursor-pointer rounded-control border-[1.5px] border-ink font-bold"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isPending}
            className={`h-12 flex-1 cursor-pointer rounded-control font-bold text-panel disabled:cursor-default ${isDanger ? "bg-danger" : "bg-ink"}`}
          >
            {submitText}
          </button>
        </div>
      </form>
    </dialog>
  );
}
