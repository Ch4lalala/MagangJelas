"use client";

import { type ComponentProps, useActionState, useRef } from "react";
import { isDone } from "@/components/is-done";
import { useSetMessage } from "@/components/messages";
import { changeItems } from "./actions";

export function useDeletionMessage(ids: number[], name: string) {
  const setMessage = useSetMessage();
  const messageId = `profil-${ids[0]}`;

  async function change(kind: "delete" | "restore", takesFocus?: boolean) {
    const form = new FormData();
    for (const id of ids) form.append("id", String(id));
    form.set("change", kind);

    setMessage(messageId);
    if (!(await isDone(changeItems, form))) {
      setMessage(messageId, {
        kind: "failed",
        text: `${name} gagal ${kind === "delete" ? "dihapus" : "dikembalikan"}`,
        onAction: () => change(kind, takesFocus),
      });
    } else if (kind === "delete") offerUndo(takesFocus);
  }

  const offerUndo = (takesFocus?: boolean) =>
    setMessage(messageId, {
      kind: "undo",
      text: `${name} dihapus`,
      onAction: () => change("restore"),
      takesFocus,
    });

  return { change, offerUndo };
}

export function DeleteButton({
  ids,
  name,
  ...button
}: { ids: number[]; name: string } & ComponentProps<"button">) {
  const { change } = useDeletionMessage(ids, name);
  const deleteButton = useRef<HTMLButtonElement>(null);

  async function deleteNow() {
    // Isinya hilang, jadi fokus keyboard butuh tempat baru
    const takesFocus = deleteButton.current?.matches(":focus-visible");
    deleteButton.current?.closest("dialog")?.close();
    await change("delete", takesFocus);
  }

  // Di server aksinya dipakai langsung, supaya tombolnya jalan tanpa JavaScript
  const [, formAction, isPending] = useActionState<unknown, FormData>(
    typeof window === "undefined" ? changeItems : deleteNow,
    null,
  );

  return (
    <form action={formAction} className="flex">
      {ids.map((id) => (
        <input key={id} type="hidden" name="id" value={id} />
      ))}
      <button
        ref={deleteButton}
        type="submit"
        name="change"
        value="delete"
        disabled={isPending}
        {...button}
      />
    </form>
  );
}
