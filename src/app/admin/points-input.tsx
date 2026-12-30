import { type KeyboardEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FieldError } from "./fields";

export function PointsInput({
  label,
  name,
  defaultValue = [],
  error,
}: {
  label: string;
  name: string;
  defaultValue?: string[];
  error?: string;
}) {
  const [points, setPoints] = useState([...defaultValue, ""]);
  const list = useRef<HTMLUListElement>(null);

  const change = (next: string[], focused: number) => {
    flushSync(() => setPoints(next.at(-1) === "" ? next : [...next, ""]));
    list.current?.querySelectorAll("textarea")[focused]?.focus();
  };

  const write = (index: number, text: string) => {
    const lines = text
      .split("\n")
      .map((line) => line.replace(/^\s*[-•*]\s+/, ""));
    change(points.toSpliced(index, 1, ...lines), index + lines.length - 1);
  };

  const pressKey = (
    event: KeyboardEvent<HTMLTextAreaElement>,
    index: number,
  ) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (points[index] === "") {
        if (index < points.length - 1)
          change(points.toSpliced(index, 1), index);
        return;
      }
      change(
        points[index + 1] === "" ? points : points.toSpliced(index + 1, 0, ""),
        index + 1,
      );
    }
    if (event.key === "Backspace" && points[index] === "" && index > 0) {
      event.preventDefault();
      change(points.toSpliced(index, 1), index - 1);
    }
  };

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 font-bold text-small">{label}</legend>
      <ul
        ref={list}
        className="list-disc rounded-control border border-field bg-panel py-3.5 pr-4 pl-10 has-focus-visible:outline-2 has-focus-visible:outline-ink has-focus-visible:outline-offset-2"
      >
        {points.map((point, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: poinnya tidak punya pengenal lain
          <li key={index}>
            <textarea
              name={name}
              value={point}
              rows={1}
              aria-label={`${label}, poin ${index + 1}`}
              aria-invalid={error ? true : undefined}
              placeholder={
                index === points.length - 1
                  ? "Tulis poin berikutnya"
                  : undefined
              }
              onChange={(event) => write(index, event.target.value)}
              onKeyDown={(event) => pressKey(event, index)}
              className="field-sizing-content block w-full resize-none outline-none! placeholder:text-ink-muted placeholder:opacity-100"
            />
          </li>
        ))}
      </ul>
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}
