"use client";

import {
  type ComponentProps,
  Fragment,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { buttonStyle } from "@/app/admin/fields";
import { type FormState, useAdminForm } from "@/app/admin/use-admin-form";
import { openDialog } from "@/components/open-dialog";
import { SidePanel } from "@/components/side-panel";

export function EditPanel({
  id,
  title,
  text,
  button,
  children,
}: {
  id: string;
  title: string;
  text?: string;
  button: ComponentProps<"button">;
  children: ReactNode;
}) {
  // Setiap dibuka, formulirnya dibuat ulang. Tanpa ini, isian yang batal disimpan
  // dan isi lama yang sudah diubah dari panel lain muncul lagi.
  const [round, setRound] = useState(0);
  const opener = openDialog(id);

  return (
    <>
      <button
        type="button"
        {...opener}
        {...button}
        onClick={(event) => {
          setRound(round + 1);
          opener.onClick(event);
          button.onClick?.(event);
        }}
      />
      <SidePanel
        id={id}
        open={false}
        title={title}
        text={text}
        // Klik di luar panel tidak menutupnya, supaya tulisan panjang tidak hilang tanpa sengaja
        closedby="closerequest"
      >
        <Fragment key={round}>{children}</Fragment>
      </SidePanel>
    </>
  );
}

export function EditForm({
  action,
  onSaved,
  canCancel,
  saveText = "Simpan",
  cancelText = canCancel && "Batal",
  children,
}: {
  action: (previous: FormState, form: FormData) => Promise<FormState>;
  onSaved?: () => void;
  canCancel?: boolean;
  saveText?: string;
  cancelText?: string | false;
  children: (errors: Record<string, string>) => ReactNode;
}) {
  const { state, isPending, formProps } = useAdminForm(
    async (previous, form) => {
      const answer = await action(previous, form);
      // Tidak di useEffect, karena panelnya bisa ikut hilang bersama isinya
      if (!answer?.message) onSaved?.();
      return answer;
    },
  );
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;
    if (state.message) {
      form.current
        ?.querySelector<HTMLElement>("[aria-invalid], [data-invalid]")
        ?.focus();
    } else {
      form.current?.closest("dialog")?.close();
    }
  }, [state]);

  return (
    <form ref={form} {...formProps} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 empty:hidden">
        {children(state?.fields ?? {})}
      </div>
      <p role="status" className="font-bold text-danger empty:hidden">
        {!isPending && state?.message}
      </p>
      <div className="flex flex-col gap-2">
        <button type="submit" disabled={isPending} className={buttonStyle.main}>
          {isPending ? "Menyimpan…" : saveText}
        </button>
        {cancelText && (
          <button
            type="button"
            onClick={(event) => event.currentTarget.closest("dialog")?.close()}
            className={buttonStyle.outline}
          >
            {cancelText}
          </button>
        )}
      </div>
    </form>
  );
}
