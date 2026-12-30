"use client";

import { IconCheck, IconChevronDown } from "@tabler/icons-react";
import { usePathname } from "next/navigation";
import { type ReactNode, useActionState, useRef } from "react";
import {
  interviewStepText,
  type Stage,
  type Status,
  splitStage,
  stageText,
  statusText,
} from "@/lib/application-stage";
import { type ApplicationChange, changeApplication } from "./actions";
import {
  type MarkedJob,
  type MoveCard,
  useChangeApplication,
} from "./use-change-application";

const dotColor: Record<Status, string> = {
  applied: "bg-stone",
  interview: "bg-ink",
  offer: "bg-ok",
  rejected: "bg-danger",
};

export function StatusDot({
  status,
  className = "size-2",
}: {
  status: Status;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`shrink-0 rounded-full ${dotColor[status]} ${className}`}
    />
  );
}

export function StatusLabel({ stage }: { stage: Stage }) {
  return (
    <span className="flex items-center gap-1.5 text-small">
      <StatusDot status={splitStage(stage).status} />
      {stageText[stage]}
      <IconChevronDown size={16} aria-hidden />
    </span>
  );
}

export const findStatusButton = (id: number) =>
  document.querySelector<HTMLElement>(`[popovertarget="status-${id}"]`);

const menuItem =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-control px-3 py-[7px] text-left hover:bg-page pointer-coarse:py-2.5";

export function StatusMenu({
  application,
  moveCard,
  onEditNote,
  noteLabel,
  className,
  children,
}: {
  application: MarkedJob;
  moveCard?: MoveCard;
  onEditNote?: () => void;
  noteLabel?: string;
  className: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const change = useChangeApplication(moveCard);
  const menu = useRef<HTMLDivElement>(null);
  const { id, title, stage } = application;
  const { status } = splitStage(stage);

  async function choose(form: FormData) {
    const isChanged = change(
      application,
      form.get("change") as ApplicationChange,
    );
    menu.current?.hidePopover();
    await isChanged;
  }

  // Di server aksinya dipakai langsung, supaya tombolnya jalan tanpa JavaScript
  const [, formAction] = useActionState<unknown, FormData>(
    typeof window === "undefined"
      ? changeApplication
      : (_, form) => choose(form),
    null,
  );

  return (
    <>
      <button
        type="button"
        popoverTarget={`status-${id}`}
        aria-label={`Status ${title}: ${stageText[stage]}`}
        className={className}
      >
        {children}
      </button>
      <div
        ref={menu}
        id={`status-${id}`}
        popover="auto"
        className="w-[230px] overflow-y-auto rounded-card border border-stone bg-panel p-2 text-ink shadow-[0_8px_24px] shadow-ink/14 supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:my-2 supports-[position-area:bottom]:max-h-[max(15rem,100%-1rem)] supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]"
      >
        <form action={formAction}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="kembali" value={pathname} />
          <p className="px-3 pt-2 pb-1 text-ink-muted text-small">
            Tahap interview
          </p>
          {Object.entries(interviewStepText).map(([step, label]) => (
            <button
              key={step}
              type="submit"
              name="change"
              value={step}
              aria-current={step === stage || undefined}
              className={`${menuItem} justify-between aria-[current]:bg-cream aria-[current]:font-bold`}
            >
              {label}
              {step === stage && <IconCheck size={20} aria-hidden />}
            </button>
          ))}
          <hr className="my-1.5 border-line" />
          <p className="px-3 pt-2 pb-1 text-ink-muted text-small">Pindah ke</p>
          {(["applied", "offer", "rejected"] as const)
            .filter((other) => other !== status)
            .map((other) => (
              <button
                key={other}
                type="submit"
                name="change"
                value={other}
                className={menuItem}
              >
                <StatusDot status={other} />
                {statusText[other]}
              </button>
            ))}
          <hr className="my-1.5 border-line" />
          {onEditNote && (
            <button
              type="button"
              onClick={() => {
                menu.current?.hidePopover();
                onEditNote();
              }}
              className={menuItem}
            >
              {noteLabel}
            </button>
          )}
          <button
            type="submit"
            name="change"
            value="delete"
            className={`${menuItem} text-danger`}
          >
            Hapus lamaran
          </button>
        </form>
      </div>
    </>
  );
}
