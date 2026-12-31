"use client";

import {
  type Announcements,
  DndContext,
  DragOverlay,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import Link from "next/link";
import {
  type ReactNode,
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { Count } from "@/components/count";
import {
  type Stage,
  type Status,
  splitStage,
  statusText,
} from "@/lib/application-stage";
import {
  ApplicationCard,
  type BoardApplication,
  DraggedCard,
} from "./application-card";
import { findStatusButton, StatusDot } from "./status-menu";
import { useChangeApplication } from "./use-change-application";

const statuses = Object.keys(statusText) as Status[];

// Panah kiri dan kanan langsung ke kolom sebelahnya
const goToNextColumn: KeyboardCoordinateGetter = (
  event,
  { context: { active, over, droppableRects } },
) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.code];
  if (!step) return;
  const current = over?.id ?? active?.data.current?.status;
  const rect = droppableRects.get(statuses[statuses.indexOf(current) + step]);
  return rect && { x: rect.left, y: rect.top };
};

function Column({
  status,
  count,
  children,
}: {
  status: Status;
  count: number;
  children: ReactNode;
}) {
  const { setNodeRef, isOver, active } = useDroppable({ id: status });
  const isTarget = isOver && active?.data.current?.status !== status;

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`kolom-${status}`}
      className="flex min-w-0 flex-col gap-2.5"
    >
      <div className="flex items-center gap-2.5 rounded-[10px] border border-line bg-panel py-[11px] pr-3 pl-3.5 font-bold">
        <StatusDot status={status} className="size-2.5" />
        <h2 id={`kolom-${status}`} className="flex-1">
          {statusText[status]}
        </h2>
        <p className="rounded-[6px] bg-page px-[9px] py-[3px] text-small">
          <Count value={count} />
        </p>
      </div>
      <ul
        className={`flex max-h-[540px] min-h-16 flex-1 flex-col gap-2.5 overflow-y-auto rounded-card bg-cream p-2 [scrollbar-color:var(--color-stone-dark)_transparent] [scrollbar-width:thin] md:min-h-60 ${isTarget ? "outline-2 outline-ink -outline-offset-2" : ""}`}
      >
        {children}
        {isTarget && (
          <li
            aria-hidden
            style={{ height: active?.rect.current.initial?.height }}
            className="shrink-0 rounded-card border border-stone-dark border-dashed"
          />
        )}
      </ul>
    </section>
  );
}

export function Board({ applications }: { applications: BoardApplication[] }) {
  const [shown, showMove] = useOptimistic(
    applications,
    (current, { id, stage }: { id: number; stage: Stage }) => {
      const moved = current.find((application) => application.id === id);
      return moved
        ? [
            ...current.filter((application) => application !== moved),
            { ...moved, stage },
          ]
        : current;
    },
  );
  const movedId = useRef<number>(null);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const dragged = shown.find(({ id }) => id === draggedId);
  const change = useChangeApplication(moveCard);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Ditahan sebentar, supaya halamannya tetap bisa digulir dengan jari
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: goToNextColumn }),
  );

  function moveCard(id: number, stage: Stage) {
    if (document.activeElement?.matches(":focus-visible")) movedId.current = id;
    showMove({ id, stage });
  }

  // Kartu yang pindah kolom dibuat ulang, jadi fokus keyboard-nya hilang
  useEffect(() => {
    if (movedId.current === null) return;
    if (document.activeElement === document.body) {
      findStatusButton(movedId.current)?.focus();
    }
    if (shown === applications) movedId.current = null;
  });

  const titleOf = (id: unknown) =>
    shown.find((application) => application.id === id)?.title;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `${titleOf(active.id)} diangkat.`,
    // Langsung menimpa pengumuman di atas, jadi judulnya disebut lagi
    onDragOver: ({ active, over }) =>
      `${titleOf(active.id)} di ${over ? `kolom ${statusText[over.id as Status]}` : "luar kolom"}.`,
    onDragEnd: ({ active, over }) =>
      `${titleOf(active.id)} diletakkan${over ? ` di kolom ${statusText[over.id as Status]}` : ""}.`,
    onDragCancel: ({ active }) => `${titleOf(active.id)} batal digeser.`,
  };

  return (
    <DndContext
      id="papan"
      sensors={sensors}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Tekan spasi untuk mengangkat kartu, panah kiri atau kanan untuk pindah kolom, spasi lagi untuk meletakkan, dan Esc untuk batal.",
        },
      }}
      onDragStart={({ active }) => setDraggedId(Number(active.id))}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={({ active, over }) => {
        setDraggedId(null);
        const status = over?.id as Status | undefined;
        if (!dragged || !status || status === active.data.current?.status) {
          return;
        }
        startTransition(() => change(dragged, status));
      }}
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statuses.map((status) => {
          const cards = shown.filter(
            ({ stage }) => splitStage(stage).status === status,
          );
          return (
            <Column key={status} status={status} count={cards.length}>
              {status === "applied" && shown.length === 0 && (
                <li className="rounded-card bg-panel px-3.5 py-4">
                  <h3 className="font-bold">Mulai dari sini</h3>
                  <p className="my-3 text-ink-muted text-small">
                    Lamar satu lowongan, lalu tekan “Tandai sudah melamar”.
                  </p>
                  <Link
                    href="/"
                    className="flex h-12 items-center justify-center rounded-control bg-ink font-bold text-panel"
                  >
                    Lihat lowongan
                  </Link>
                </li>
              )}
              {cards.map((application) => (
                <ApplicationCard
                  key={application.id}
                  application={application}
                  moveCard={moveCard}
                />
              ))}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && <DraggedCard application={dragged} />}
      </DragOverlay>
    </DndContext>
  );
}
