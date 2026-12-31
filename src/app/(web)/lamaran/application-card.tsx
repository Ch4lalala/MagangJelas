"use client";

import { useDraggable } from "@dnd-kit/core";
import { IconCalendar, IconGripVertical } from "@tabler/icons-react";
import Link from "next/link";
import {
  type HTMLAttributes,
  type ReactNode,
  startTransition,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { CompanyLogo } from "@/components/company-logo";
import {
  MAX_NOTE_LENGTH,
  NO_NEWS_DAYS,
  splitStage,
} from "@/lib/application-stage";
import { shortDateText } from "@/lib/job-text";
import { findStatusButton, StatusLabel, StatusMenu } from "./status-menu";
import {
  type MarkedJob,
  type MoveCard,
  useChangeApplication,
} from "./use-change-application";

export type BoardApplication = MarkedJob & {
  companyName: string;
  companyLogoPath: string | null;
  isPublished: boolean;
  note: string | null;
  appliedOn: string;
  changedOn: string;
  daysAgo: number;
};

function CardContent({
  application: {
    slug,
    title,
    companyName,
    companyLogoPath,
    isPublished,
    note,
    stage,
    appliedOn,
    changedOn,
    daysAgo,
  },
  dragProps,
  handle,
  noteForm,
  status,
}: {
  application: BoardApplication;
  dragProps?: HTMLAttributes<HTMLDivElement>;
  handle: ReactNode;
  noteForm?: ReactNode;
  status: ReactNode;
}) {
  return (
    <>
      <div
        {...dragProps}
        className="flex flex-col gap-2.5 px-3 py-3.5 text-small"
      >
        <div className="flex gap-2.5">
          <CompanyLogo name={companyName} path={companyLogoPath} size={44} />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <h3 className="font-bold text-body">
              {isPublished ? (
                <Link href={`/lowongan/${slug}`} prefetch={false}>
                  {title}
                </Link>
              ) : (
                title
              )}
            </h3>
            <p className="mt-0.5 text-ink-muted">{companyName}</p>
          </div>
          {handle}
        </div>
        {!isPublished && (
          <p className="text-ink-muted">Lowongannya sudah tidak ditampilkan</p>
        )}
        {stage !== "applied" && (
          <p className="text-ink-muted">Melamar {shortDateText(appliedOn)}</p>
        )}
        {stage === "applied" && daysAgo >= NO_NEWS_DAYS && (
          <p className="font-bold">{daysAgo} hari belum ada kabar</p>
        )}
        {noteForm ||
          (note && <p className="whitespace-pre-line wrap-anywhere">{note}</p>)}
      </div>
      <div className="flex flex-wrap items-center gap-x-1.5 border-line border-t py-2.5 pr-2.5 pl-3">
        <IconCalendar
          size={18}
          aria-hidden
          className="shrink-0 text-stone-dark"
        />
        <p className="flex-1 whitespace-nowrap text-ink-muted text-small">
          {changedOn}
        </p>
        {status}
      </div>
    </>
  );
}

function NoteForm({
  application,
  onClose,
}: {
  application: BoardApplication;
  onClose: () => void;
}) {
  const change = useChangeApplication();
  const field = useRef<HTMLTextAreaElement>(null);
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    field.current?.focus();
    field.current?.setSelectionRange(MAX_NOTE_LENGTH, MAX_NOTE_LENGTH);
  }, []);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const note = field.current?.value;
        startSaving(() =>
          change(application, "note", {
            note,
            onDone: () => startTransition(onClose),
          }),
        );
      }}
    >
      <textarea
        ref={field}
        name="note"
        aria-label={`Catatan ${application.title}`}
        defaultValue={application.note ?? ""}
        maxLength={MAX_NOTE_LENGTH}
        rows={2}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
        className="field-sizing-content block max-h-60 w-full resize-none rounded-control border-[1.5px] border-ink px-2.5 py-2 pointer-coarse:text-body"
      />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-9 cursor-pointer rounded-control border border-stone font-bold pointer-coarse:h-11"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="h-9 cursor-pointer rounded-control bg-ink font-bold text-panel disabled:cursor-default pointer-coarse:h-11"
        >
          Simpan
        </button>
      </div>
    </form>
  );
}

export function ApplicationCard({
  application,
  moveCard,
}: {
  application: BoardApplication;
  moveCard: MoveCard;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const { id, title, note, stage } = application;
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } =
    useDraggable({
      id,
      data: { status: splitStage(stage).status },
      attributes: { roleDescription: "bisa digeser" },
      disabled: isEditing,
    });

  function closeNote() {
    setIsEditing(false);
    findStatusButton(id)?.focus();
  }

  return (
    <li
      ref={setNodeRef}
      className={`shrink-0 rounded-card border ${
        isDragging
          ? "border-stone-dark border-dashed *:opacity-0"
          : `bg-panel has-[:popover-open]:border-ink ${isEditing ? "border-ink" : "border-line"}`
      }`}
    >
      <CardContent
        application={application}
        dragProps={listeners}
        handle={
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            aria-label={`Geser ${title}`}
            className="-my-3 -mr-3 -ml-2.5 flex size-11 shrink-0 cursor-grab items-center justify-center rounded-control text-stone-dark"
          >
            <IconGripVertical size={20} aria-hidden />
          </button>
        }
        noteForm={
          isEditing && (
            <NoteForm application={application} onClose={closeNote} />
          )
        }
        status={
          <StatusMenu
            application={application}
            moveCard={moveCard}
            onEditNote={() => setIsEditing(true)}
            noteLabel={note ? "Ubah catatan" : "Tulis catatan"}
            className="-my-3 flex h-11 cursor-pointer items-center rounded-control"
          >
            <StatusLabel stage={stage} />
          </StatusMenu>
        }
      />
    </li>
  );
}

export function DraggedCard({
  application,
}: {
  application: BoardApplication;
}) {
  return (
    <div className="rotate-5 cursor-grabbing rounded-card border-[1.5px] border-ink bg-panel shadow-[0_8px_24px] shadow-ink/14">
      <CardContent
        application={application}
        handle={
          <IconGripVertical
            size={20}
            aria-hidden
            className="shrink-0 text-stone-dark"
          />
        }
        status={<StatusLabel stage={application.stage} />}
      />
    </div>
  );
}
