"use client";

import {
  type ComponentProps,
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
  text: string;
  button: ComponentProps<"button">;
  children: ReactNode;
}) {
  // Isian yang batal disimpan tidak boleh muncul lagi saat panelnya dibuka
  const [round, setRound] = useState(0);

  return (
    <>
      <button type="button" {...openDialog(id)} {...button} />
      <SidePanel
        key={round}
        id={id}
        open={false}
        title={title}
        text={text}
        // Klik di luar panel tidak menutupnya, supaya tulisan panjang tidak hilang tanpa sengaja
        closedby="closerequest"
        onClose={(event) => {
          if (event.target === event.currentTarget) setRound(round + 1);
        }}
      >
        {children}
      </SidePanel>
    </>
  );
}

export function EditForm({
  action,
  onSaved,
  canCancel,
  children,
}: {
  action: (previous: FormState, form: FormData) => Promise<FormState>;
  onSaved?: () => void;
  canCancel?: boolean;
  children: (errors: Record<string, string>) => ReactNode;
}) {
  const { state, isPending, formProps } = useAdminForm(action);
  const form = useRef<HTMLFormElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya sekali untuk setiap jawaban server
  useEffect(() => {
    if (!state) return;
    if (state.message) {
      form.current
        ?.querySelector<HTMLElement>("[aria-invalid], [data-invalid]")
        ?.focus();
    } else {
      form.current?.closest("dialog")?.close();
      onSaved?.();
    }
  }, [state]);

  return (
    <form ref={form} {...formProps} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">{children(state?.fields ?? {})}</div>
      <p role="status" className="font-bold text-danger empty:hidden">
        {!isPending && state?.message}
      </p>
      <div className="flex flex-col gap-2">
        <button type="submit" disabled={isPending} className={buttonStyle.main}>
          {isPending ? "Menyimpan…" : "Simpan"}
        </button>
        {canCancel && (
          <button
            type="button"
            onClick={(event) => event.currentTarget.closest("dialog")?.close()}
            className={buttonStyle.outline}
          >
            Batal
          </button>
        )}
      </div>
    </form>
  );
}
