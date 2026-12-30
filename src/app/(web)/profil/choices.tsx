"use client";

import { IconPlus } from "@tabler/icons-react";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { isDone } from "@/components/is-done";
import { useSetMessage } from "@/components/messages";
import { roleGroupText } from "@/lib/job-text";
import { addChoice } from "./actions";

export const addButtonStyle =
  "relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-stone after:absolute after:-inset-1.5";

function useAddChoice(name: string, onAdded?: () => void) {
  const setMessage = useSetMessage();

  async function add(form: FormData) {
    const messageId = `tambah-${form.get("kind")}`;
    setMessage(messageId);
    if (await isDone(addChoice, form)) onAdded?.();
    else {
      setMessage(messageId, {
        kind: "failed",
        text: `${name} gagal ditambahkan`,
        onAction: () => add(form),
      });
    }
  }

  // Di server aksinya dipakai langsung, supaya tombolnya jalan tanpa JavaScript
  const [, formAction] = useActionState<unknown, FormData>(
    typeof window === "undefined" ? addChoice : (_, form) => add(form),
    null,
  );
  return formAction;
}

export function AddRole({ chosen }: { chosen: string[] }) {
  const menu = useRef<HTMLDivElement>(null);
  const formAction = useAddChoice("Posisi", () => menu.current?.hidePopover());
  const roles = Object.entries(roleGroupText).filter(
    ([role]) => !chosen.includes(role),
  );
  if (roles.length === 0) return null;

  return (
    <>
      <button
        type="button"
        popoverTarget="add-role"
        aria-label="Tambah posisi yang dicari"
        className={addButtonStyle}
      >
        <IconPlus size={18} aria-hidden />
      </button>
      <div
        ref={menu}
        id="add-role"
        popover="auto"
        className="w-[230px] overflow-y-auto rounded-card border border-stone bg-panel p-2 text-ink shadow-[0_8px_24px] shadow-ink/14 supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:my-2 supports-[position-area:bottom]:max-h-[max(15rem,100%-1rem)] supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]"
      >
        <form action={formAction}>
          <input type="hidden" name="kind" value="target_role" />
          {roles.map(([role, label]) => (
            <button
              key={role}
              type="submit"
              name="title"
              value={role}
              className="flex w-full cursor-pointer items-center rounded-control px-3 py-[7px] text-left hover:bg-page pointer-coarse:py-2.5"
            >
              {label}
            </button>
          ))}
        </form>
      </div>
    </>
  );
}

export function AddSkill({ suggestions }: { suggestions: string[] }) {
  return (
    <SkillForm suggestions={suggestions} action={useAddChoice("Keahlian")} />
  );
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
      <input type="hidden" name="kind" value="skill" />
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
