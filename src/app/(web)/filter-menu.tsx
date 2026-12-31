"use client";

import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

export function FilterMenu({
  id,
  icon,
  label,
  value,
  isSort = false,
  resetLink,
  className = "",
  children,
}: {
  id: string;
  icon: ReactNode;
  label: string;
  value?: string;
  isSort?: boolean;
  resetLink?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const isFilled = Boolean(value) && !isSort;

  return (
    <div className="shrink-0">
      <button
        type="button"
        popoverTarget={id}
        aria-label={isFilled ? `${label}: ${value}` : undefined}
        className={`flex h-11 cursor-pointer items-center gap-2 rounded-pill border pr-3 pl-4 ${isFilled ? "border-cream bg-cream" : "border-stone bg-panel"}`}
      >
        <span className="text-ink-muted">{icon}</span>
        {!isFilled && label}
        {isSort && <span aria-hidden className="h-5 w-px bg-stone" />}
        {value && (
          <strong className="max-w-60 truncate font-bold">{value}</strong>
        )}
        <IconChevronDown size={18} aria-hidden className="dropdown-arrow" />
      </button>
      <div
        id={id}
        popover="auto"
        className={`dropdown w-[290px] max-w-[calc(100vw-2rem)] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:my-2 supports-[position-area:bottom]:mr-4 supports-[position-area:bottom]:max-h-[max(15rem,100%-1rem)] supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline,flip-block] ${className}`}
      >
        <div className="rounded-card border border-stone bg-panel p-2 text-ink shadow-[0_8px_24px] shadow-ink/14">
          <div className="flex justify-between border-line border-b px-3 pt-2 pb-3 font-bold text-ink-muted text-small">
            <p>{label}</p>
            {resetLink}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
