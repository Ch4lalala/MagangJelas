"use client";

import { IconTrash } from "@tabler/icons-react";
import { useActionState, useRef } from "react";
import { isDone } from "@/components/is-done";
import { useSetMessage } from "@/components/messages";
import { changeAlert } from "./actions";

const failedText = {
  on: "Alert gagal dinyalakan",
  off: "Alert gagal dimatikan",
  delete: "Alert gagal dihapus",
  restore: "Alert gagal dikembalikan",
};

export function AlertRow({
  id,
  name,
  isActive,
  newJobs,
}: {
  id: string;
  name: string;
  isActive: boolean;
  newJobs: number;
}) {
  const setMessage = useSetMessage();
  const deleteButton = useRef<HTMLButtonElement>(null);

  async function change(form: FormData) {
    const kind = form.get("change") as keyof typeof failedText;
    // Barisnya hilang, jadi fokus keyboard butuh tempat baru
    const takesFocus = deleteButton.current?.matches(":focus-visible");
    setMessage(id);
    if (!(await isDone(changeAlert, form))) {
      setMessage(id, {
        kind: "failed",
        text: failedText[kind],
        onAction: () => change(form),
      });
    } else if (kind === "delete") {
      const restoring = new FormData();
      restoring.set("id", id);
      restoring.set("change", "restore");
      setMessage(id, {
        kind: "undo",
        text: `Alert “${name}” dihapus`,
        onAction: () => change(restoring),
        takesFocus,
      });
    }
  }

  // Di server aksinya dipakai langsung, supaya tombolnya jalan tanpa JavaScript
  const [, formAction, isPending] = useActionState<unknown, FormData>(
    typeof window === "undefined" ? changeAlert : (_, form) => change(form),
    null,
  );

  return (
    <li className="flex items-center gap-2 py-4">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <p className="font-bold">{name}</p>
        <p className="mt-0.5 text-ink-muted text-small">
          {!isActive && "Dimatikan"}
          {isActive &&
            (newJobs > 0
              ? `${newJobs} lowongan baru minggu ini`
              : "Belum ada yang baru minggu ini")}
        </p>
      </div>
      <form action={formAction} className="flex shrink-0 gap-0.5">
        <input type="hidden" name="id" value={id} />
        <button
          type="submit"
          name="change"
          value={isActive ? "off" : "on"}
          role="switch"
          aria-checked={isActive}
          aria-label={`Alert ${name}`}
          disabled={isPending}
          className="group flex h-11 cursor-pointer items-center rounded-control px-1"
        >
          <span
            aria-hidden
            className={`switch flex w-12 rounded-pill p-1 ${isActive ? "bg-ink before:grow" : "bg-stone-dark"}`}
          >
            <span className="h-5 w-5 rounded-full bg-panel transition-[width] duration-press ease-out motion-safe:group-active:w-[27px]" />
          </span>
        </button>
        <button
          ref={deleteButton}
          type="submit"
          name="change"
          value="delete"
          aria-label={`Hapus alert ${name}`}
          disabled={isPending}
          className="flex size-11 cursor-pointer items-center justify-center rounded-control text-ink-muted"
        >
          <IconTrash size={20} aria-hidden />
        </button>
      </form>
    </li>
  );
}
