"use client";

import { startTransition } from "react";
import { isDone } from "@/components/is-done";
import { useSetMessage } from "@/components/messages";
import { type Stage, stageText } from "@/lib/application-stage";
import { track } from "@/lib/track";
import { type ApplicationChange, changeApplication } from "./actions";

export type MarkedJob = {
  id: number;
  slug: string;
  title: string;
  stage: Stage;
};

export type MoveCard = (id: number, stage: Stage) => void;

const failedText = {
  note: "Catatan gagal disimpan",
  delete: "Lamaran gagal dihapus",
  restore: "Lamaran gagal dikembalikan",
};

const isStage = (change: ApplicationChange): change is Stage =>
  change in stageText;

export function useChangeApplication(moveCard?: MoveCard) {
  const setMessage = useSetMessage();

  return async function change(
    application: MarkedJob,
    kind: ApplicationChange,
    { note, onDone }: { note?: string; onDone?: () => void } = {},
  ) {
    const { id, slug, title } = application;
    // Kartunya hilang, jadi fokus keyboard butuh tempat baru
    const takesFocus = document.activeElement?.matches(":focus-visible");
    const form = new FormData();
    form.set("id", String(id));
    form.set("change", kind);
    if (note !== undefined) form.set("note", note);

    setMessage(slug);
    if (isStage(kind)) moveCard?.(id, kind);
    if (!(await isDone(changeApplication, form))) {
      setMessage(slug, {
        kind: "failed",
        text: isStage(kind) ? "Status gagal diubah" : failedText[kind],
        onAction: () =>
          startTransition(() => change(application, kind, { note, onDone })),
      });
      return;
    }
    if (isStage(kind)) track("status lamaran diubah");
    onDone?.();
    if (kind === "delete") {
      setMessage(slug, {
        kind: "undo",
        text: `${title} dihapus dari lamaran`,
        onAction: () => change(application, "restore"),
        takesFocus,
      });
    }
  };
}
