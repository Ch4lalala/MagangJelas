"use client";

import { IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";
import { roleGroupText } from "@/lib/job-text";
import { Checkbox } from "./fields";

type RoleGroup = keyof typeof roleGroupText;

export function RoleGroupPicker({
  defaultValue,
}: {
  defaultValue: RoleGroup[];
}) {
  const [chosen, setChosen] = useState(defaultValue);

  return (
    <>
      <button
        type="button"
        popoverTarget="role-groups"
        className="flex h-[50px] max-w-full cursor-pointer items-center justify-between gap-2 rounded-control border-[1.5px] border-field bg-panel pr-3 pl-4"
      >
        <span className="sr-only">Kelompok posisi:</span>
        <span className="truncate">
          {chosen.map((group) => roleGroupText[group]).join(", ") ||
            "Belum dipilih"}
        </span>
        <IconChevronDown
          size={20}
          aria-hidden
          className="dropdown-arrow shrink-0"
        />
      </button>
      <div
        id="role-groups"
        popover="auto"
        className="dropdown max-h-[max(15rem,100%-1rem)] w-[290px] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:my-2 supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline,flip-block]"
      >
        <div className="rounded-card border border-stone bg-panel px-4 py-2 text-ink shadow-[0_8px_24px] shadow-ink/14">
          {Object.entries(roleGroupText).map(([value, label]) => {
            const group = value as RoleGroup;
            return (
              <Checkbox
                key={group}
                label={label}
                name="roleGroups"
                value={group}
                checked={chosen.includes(group)}
                onChange={(event) =>
                  setChosen(
                    event.target.checked
                      ? [...chosen, group]
                      : chosen.filter((other) => other !== group),
                  )
                }
              />
            );
          })}
        </div>
      </div>
    </>
  );
}
