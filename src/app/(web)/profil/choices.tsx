"use client";

import { IconPlus } from "@tabler/icons-react";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { isDone } from "@/components/is-done";
import { useSetMessage } from "@/components/messages";
import { addSkill } from "./actions";

export const addButtonStyle =
  "relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-stone after:absolute after:-inset-1.5";

const MESSAGE_ID = "tambah-keahlian";

export function AddSkill({ suggestions }: { suggestions: string[] }) {
  const setMessage = useSetMessage();

  async function add(form: FormData) {
    setMessage(MESSAGE_ID);
    if (await isDone(addSkill, form)) return;
    setMessage(MESSAGE_ID, {
      kind: "failed",
      text: "Keahlian gagal ditambahkan",
      onAction: () => add(form),
    });
  }

  // Di server aksinya dipakai langsung, supaya tombolnya jalan tanpa JavaScript
  const [, formAction] = useActionState<unknown, FormData>(
    typeof window === "undefined" ? addSkill : (_, form) => add(form),
    null,
  );
  return <SkillForm suggestions={suggestions} action={formAction} />;
}

export function SkillForm({
  suggestions,
  action,
}: {
  suggestions: string[];
  action: (form: FormData) => void;
}) {
  const listId = useId();
  const [isAdding, setIsAdding] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isAdding) input.current?.focus();
  }, [isAdding]);

  return (
    <form action={action} className="flex items-center gap-2">
      {isAdding && (
        <>
          <input
            ref={input}
            name="title"
            required
            list={listId}
            maxLength={40}
            autoComplete="off"
            enterKeyHint="done"
            aria-label="Keahlian baru"
            placeholder="Contoh: React"
            onBlur={(event) => {
              if (!event.target.value) setIsAdding(false);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              // Panel hasil CV di sekelilingnya tidak ikut tertutup
              event.preventDefault();
              setIsAdding(false);
              addButton.current?.focus();
            }}
            className="h-8 w-36 rounded-pill border border-stone bg-panel px-3 text-small placeholder:text-ink-muted placeholder:opacity-100"
          />
          <datalist id={listId}>
            {suggestions.map((skill) => (
              <option key={skill} value={skill} />
            ))}
          </datalist>
        </>
      )}
      <button
        ref={addButton}
        type={isAdding ? "submit" : "button"}
        aria-label={isAdding ? "Simpan keahlian" : "Tambah keahlian"}
        onClick={(event) => {
          if (isAdding) return;
          event.preventDefault();
          setIsAdding(true);
        }}
        className={addButtonStyle}
      >
        <IconPlus size={18} aria-hidden />
      </button>
    </form>
  );
}
