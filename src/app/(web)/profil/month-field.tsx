"use client";

import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import { useId, useRef, useState } from "react";
import { FieldError } from "@/app/admin/fields";
import { monthText } from "@/lib/profile";

const months = Array.from({ length: 12 }, (_, index) =>
  String(index + 1).padStart(2, "0"),
);
const yearButton =
  "flex size-11 cursor-pointer items-center justify-center rounded-control disabled:cursor-default disabled:opacity-40";

export function MonthField({
  label,
  name,
  value,
  onChange,
  min = "",
  thisMonth,
  isCurrent,
  error,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (month: string) => void;
  min?: string;
  thisMonth: string;
  isCurrent?: boolean;
  error?: string;
}) {
  const id = useId();
  const picker = useRef<HTMLDivElement>(null);
  const [year, setYear] = useState(
    Number((value || min || thisMonth).slice(0, 4)),
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span id={`${id}-label`} className="font-bold text-small">
        {label}
      </span>
      {!isCurrent && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        id={id}
        popoverTarget={`${id}-picker`}
        disabled={isCurrent}
        aria-labelledby={`${id}-label ${id}`}
        aria-describedby={error && `${id}-error`}
        data-invalid={error ? true : undefined}
        className="flex h-[50px] cursor-pointer items-center justify-between gap-2 rounded-control border-[1.5px] border-field bg-panel px-3.5 has-[+:popover-open]:border-ink disabled:cursor-default disabled:border-line disabled:bg-page disabled:text-ink-muted data-invalid:border-danger"
      >
        {isCurrent && "Sekarang"}
        {!isCurrent &&
          (value ? (
            monthText(value, "numeric")
          ) : (
            <span className="text-ink-muted">Pilih bulan</span>
          ))}
        <IconCalendar
          size={20}
          aria-hidden
          className="shrink-0 text-stone-dark"
        />
      </button>
      <div
        ref={picker}
        id={`${id}-picker`}
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-label`}
        className="dropdown w-[300px] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:my-2 supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]"
      >
        <div className="rounded-card border border-line bg-panel p-4 text-ink shadow-[0_8px_24px] shadow-ink/14">
          <div className="-mt-0.5 mb-2.5 flex items-center justify-between">
            <button
              type="button"
              aria-label="Tahun sebelumnya"
              disabled={year <= Number(min.slice(0, 4) || 1900)}
              onClick={() => setYear(year - 1)}
              className={yearButton}
            >
              <IconChevronLeft size={20} aria-hidden />
            </button>
            <p aria-live="polite" className="font-bold">
              {year}
            </p>
            <button
              type="button"
              aria-label="Tahun berikutnya"
              disabled={year >= 2099}
              onClick={() => setYear(year + 1)}
              className={yearButton}
            >
              <IconChevronRight size={20} aria-hidden />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-x-2 gap-y-3">
            {months.map((number) => {
              const month = `${year}-${number}`;
              return (
                <button
                  key={number}
                  type="button"
                  disabled={month < min}
                  aria-pressed={month === value}
                  onClick={() => {
                    onChange(month);
                    picker.current?.hidePopover();
                  }}
                  className="h-11 cursor-pointer rounded-control hover:bg-page disabled:cursor-default disabled:bg-transparent disabled:opacity-40 aria-pressed:bg-ink aria-pressed:font-bold aria-pressed:text-panel"
                >
                  {monthText(month)}
                </button>
              );
            })}
          </div>
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                picker.current?.hidePopover();
              }}
              className="mt-3 h-11 w-full cursor-pointer rounded-control font-bold underline hover:bg-page"
            >
              Kosongkan
            </button>
          )}
        </div>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
