import type { ReactNode } from "react";

export const editStyle =
  "relative shrink-0 cursor-pointer font-bold text-small underline after:absolute after:-inset-x-1 after:-inset-y-3";
export const trashStyle =
  "-mx-1.5 -my-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted";

export function Row({
  name,
  text,
  error,
  children,
}: {
  name?: string;
  text?: string;
  error?: string;
  children?: ReactNode;
}) {
  return (
    <div
      data-invalid={error ? true : undefined}
      className="flex items-center gap-3 border-line border-b py-3"
    >
      <div className="min-w-0 flex-1 wrap-anywhere">
        {name && <p className="font-bold">{name}</p>}
        {text && <p className="text-ink-muted text-small">{text}</p>}
        {!name && !text && <p className="text-ink-muted">Belum diisi</p>}
        {error && <p className="font-bold text-danger text-small">{error}</p>}
      </div>
      {children}
    </div>
  );
}
