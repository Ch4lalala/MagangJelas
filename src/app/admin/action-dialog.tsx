"use client";

import { type ReactNode, useId } from "react";
import { openDialog } from "@/components/open-dialog";
import { buttonStyle, FieldError } from "./fields";
import { type FormState, useAdminForm } from "./use-admin-form";

export function ActionDialog({
  label,
  buttonKind,
  title,
  jobId,
  action,
  children,
}: {
  label: string;
  buttonKind: keyof typeof buttonStyle;
  title: string;
  jobId: number;
  action: (previous: FormState, form: FormData) => Promise<FormState>;
  children: ReactNode;
}) {
  const id = useId();
  const { state, isPending, formProps } = useAdminForm(action);

  return (
    <>
      <button
        type="button"
        {...openDialog(id)}
        className={buttonStyle[buttonKind]}
      >
        {label}
      </button>
      <dialog
        id={id}
        // Bisa sudah dibuka tombolnya sebelum JavaScript selesai dimuat
        suppressHydrationWarning
        closedby="any"
        aria-label={title}
        className="m-auto w-[480px] max-w-[calc(100vw-2rem)] rounded-card bg-panel p-6 text-ink backdrop:bg-ink/40"
      >
        <form id={`${id}-close`} method="dialog" />
        <form {...formProps} className="flex flex-col gap-5">
          <h2 className="text-title">{title}</h2>
          <input type="hidden" name="id" value={jobId} />
          {children}
          <div role="alert" className="empty:hidden">
            <FieldError>{state?.message}</FieldError>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={isPending}
              className={buttonStyle.danger}
            >
              {title}
            </button>
            <button
              type="submit"
              form={`${id}-close`}
              className={buttonStyle.outline}
            >
              Batal
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
