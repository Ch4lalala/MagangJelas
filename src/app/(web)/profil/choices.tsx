"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { isDone } from "@/components/is-done";
import { useSetMessage } from "@/components/messages";
import { addSkill } from "./actions";
import { growingButton } from "./growing-button";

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
    // Ruang di kanan disediakan untuk tombolnya yang memanjang
    <form action={action} className="flex items-center gap-2 can-hover:pr-31">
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
        onClick={(event) => {
          if (isAdding) return;
          event.preventDefault();
          setIsAdding(true);
        }}
        {...growingButton(
          isAdding ? "Simpan keahlian" : "Tambah keahlian",
          "right",
        )}
      />
    </form>
  );
}
