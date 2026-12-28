import { IconPlus, IconX } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { cleanLine } from "@/lib/job-input";
import { FieldError } from "./fields";

export function SkillsInput({
  skills,
  suggestions,
  error,
  onChange,
}: {
  skills: string[];
  suggestions: string[];
  error?: string;
  onChange: (skills: string[]) => void;
}) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const add = () => {
    const typed = cleanLine(text);
    const isSame = (skill: string) =>
      skill.toLowerCase() === typed.toLowerCase();
    if (typed && !skills.some(isSame)) {
      onChange([...skills, suggestions.find(isSame) ?? typed]);
    }
    setText("");
  };

  return (
    <fieldset id="skills" className="flex scroll-mt-6 flex-col gap-2">
      <legend className="mb-2 font-bold text-small">Keahlian</legend>
      <div className="flex flex-wrap items-center gap-2">
        {skills.map((skill) => (
          <span
            key={skill}
            className="flex items-center gap-1.5 rounded-pill bg-cream py-[5px] pr-2 pl-3 text-small"
          >
            <input type="hidden" name="skills" value={skill} />
            {skill}
            <button
              type="button"
              aria-label={`Hapus ${skill}`}
              onClick={() => {
                onChange(skills.filter((other) => other !== skill));
                input.current?.focus();
              }}
              className="relative cursor-pointer rounded-full after:absolute after:-inset-3"
            >
              <IconX size={16} aria-hidden />
            </button>
          </span>
        ))}
        <input
          ref={input}
          value={text}
          list="skill-suggestions"
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          aria-label="Tambah keahlian"
          placeholder="Contoh: React"
          onChange={(event) => setText(event.target.value)}
          onBlur={add}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
          className="h-8 w-36 rounded-pill border border-stone bg-panel px-3 text-small placeholder:text-ink-muted placeholder:opacity-100"
        />
        <datalist id="skill-suggestions">
          {suggestions.map((skill) => (
            <option key={skill} value={skill} />
          ))}
        </datalist>
        <button
          type="button"
          aria-label="Tambah keahlian ini"
          onClick={() => {
            add();
            input.current?.focus();
          }}
          className="relative flex size-8 cursor-pointer items-center justify-center rounded-full border border-stone after:absolute after:-inset-1.5"
        >
          <IconPlus size={18} aria-hidden />
        </button>
      </div>
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}
