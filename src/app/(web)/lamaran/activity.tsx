"use client";

import {
  IconBookmark,
  IconChecklist,
  IconLayoutKanban,
  IconX,
} from "@tabler/icons-react";
import Link from "next/link";
import { Fragment, type KeyboardEvent, useRef, useState } from "react";
import { CompanyLogo } from "@/components/company-logo";
import { type Stage, stageText } from "@/lib/application-stage";
import { dateText } from "@/lib/job-text";
import { addDays, daysBetween } from "@/lib/wib";

export type Activity = {
  kind: "saved" | "applied" | "status_changed";
  date: string;
  slug: string;
  title: string;
  companyName: string;
  companyLogoPath: string | null;
  isPublished: boolean;
  fromStatus?: Stage | null;
  toStatus?: Stage | null;
};

const levels = [
  "border border-line bg-page",
  "bg-activity-low",
  "bg-stone",
  "bg-stone-dark",
  "bg-ink",
];

const groups = [
  {
    kind: "applied",
    Icon: IconChecklist,
    title: (count: number) => `Melamar ${count} lowongan`,
  },
  {
    kind: "status_changed",
    Icon: IconLayoutKanban,
    title: (count: number) => `Mengubah status ${count} lamaran`,
  },
  {
    kind: "saved",
    Icon: IconBookmark,
    title: (count: number) => `Menyimpan ${count} lowongan`,
  },
] as const;

const arrowDays: Record<string, number> = {
  ArrowUp: -1,
  ArrowDown: 1,
  ArrowLeft: -7,
  ArrowRight: 7,
};

const countText = (count: number) =>
  count ? `${count} aktivitas` : "Tidak ada aktivitas";

const monthOf = (date: string) => date.slice(0, 7);

function DayDetail({
  date,
  activities,
  onClose,
}: {
  date: string;
  activities: Activity[];
  onClose: () => void;
}) {
  return (
    <section
      aria-labelledby="rincian-aktivitas"
      className="border-line border-t pt-[23px]"
    >
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <h3 id="rincian-aktivitas" className="text-subtitle">
            {new Date(date).toLocaleDateString("id", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </h3>
          <p className="mt-0.5 text-ink-muted">
            {countText(activities.length)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup rincian"
          className="flex size-11 cursor-pointer items-center justify-center rounded-control"
        >
          <IconX size={24} aria-hidden />
        </button>
      </div>
      <div className="mt-5">
        {groups.map(({ kind, Icon, title }) => {
          const items = activities.filter((activity) => activity.kind === kind);
          if (items.length === 0) return null;
          return (
            <div key={kind} className="group flex gap-4">
              <div className="flex flex-col items-center">
                <span className="flex size-9 items-center justify-center rounded-full bg-cream">
                  <Icon size={20} aria-hidden />
                </span>
                <span className="w-0.5 flex-1 bg-cream group-last:hidden" />
              </div>
              <div className="min-w-0 flex-1 pt-1.5 pb-6 group-last:pb-0">
                <h4 className="font-bold">
                  {title(new Set(items.map(({ slug }) => slug)).size)}
                </h4>
                <ul className="mt-2.5 flex flex-col gap-2.5">
                  {items.map((item, index) => (
                    <li
                      // biome-ignore lint/suspicious/noArrayIndexKey: lamaran yang sama bisa berubah beberapa kali sehari
                      key={index}
                      className="flex gap-3"
                    >
                      <CompanyLogo
                        name={item.companyName}
                        path={item.companyLogoPath}
                        size={32}
                      />
                      <div className="flex min-w-0 flex-1 flex-wrap gap-x-3 pt-1 wrap-anywhere">
                        {item.isPublished ? (
                          <Link
                            href={`/lowongan/${item.slug}`}
                            prefetch={false}
                            className="underline underline-offset-4"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          item.title
                        )}
                        <span className="text-ink-muted">
                          {item.companyName}
                        </span>
                        {item.fromStatus && item.toStatus && (
                          <span className="pt-0.5 text-ink-muted text-small md:ml-auto">
                            {stageText[item.fromStatus]} menjadi{" "}
                            {stageText[item.toStatus]}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ActivityGrid({
  firstDay,
  today,
  activities,
}: {
  firstDay: string;
  today: string;
  activities: Activity[];
}) {
  const [selected, setSelected] = useState<string | null>(null);
  // Hanya satu kotak yang masuk urutan Tab, sisanya dicapai dengan panah
  const [tabStop, setTabStop] = useState(today);
  const grid = useRef<HTMLDivElement>(null);

  const counts = new Map<string, number>();
  for (const { date } of activities) {
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  const weeks = Array.from(
    { length: Math.ceil((daysBetween(firstDay, today) + 1) / 7) },
    (_, week) =>
      Array.from({ length: 7 }, (_, day) =>
        addDays(firstDay, week * 7 + day),
      ).filter((date) => date <= today),
  );

  const focusDay = (date: string) =>
    grid.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus();

  function moveFocus(event: KeyboardEvent) {
    const days = arrowDays[event.key];
    if (!days) return;
    event.preventDefault();
    focusDay(addDays(tabStop, days));
  }

  return (
    <section className="mt-6 flex flex-col gap-[18px] rounded-card border border-line bg-panel px-5 pt-6 pb-[22px] lg:px-7">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="flex-1 basis-60 text-subtitle">
          {activities.length
            ? `${activities.length} aktivitas dalam setahun terakhir`
            : "Belum ada aktivitas"}
        </h2>
        <p className="flex items-center gap-1 text-ink-muted text-small">
          Sedikit
          {levels.map((level) => (
            <span
              key={level}
              aria-hidden
              className={`size-[15px] rounded-[3px] ${level}`}
            />
          ))}
          Banyak
        </p>
      </div>
      {/* Dibalik supaya layar sempit mulai dari hari ini. Ruang di atasnya untuk
          keterangan kotak, di kanannya untuk nama bulan terakhir */}
      <div className="-mt-5 -mr-5 -mb-1 flex flex-row-reverse overflow-x-auto pt-5 pr-5 pb-1 text-ink-muted text-small">
        {/* biome-ignore lint/a11y/useSemanticElements: kumpulan tombol, bukan isian formulir */}
        <div
          ref={grid}
          role="group"
          aria-label="Aktivitas per hari"
          onKeyDown={moveFocus}
          style={{
            gridTemplateColumns: `max-content repeat(${weeks.length}, minmax(12px, 1fr))`,
          }}
          className="grid w-full min-w-min shrink-0 grid-rows-[20px_repeat(7,auto)] gap-[clamp(3px,.25vw,6px)]"
        >
          <div
            aria-hidden
            className="sticky left-0 z-1 row-span-full grid grid-rows-subgrid items-center bg-panel pr-2 leading-0"
          >
            <p className="row-start-2">Sen</p>
            <p className="row-start-4">Rab</p>
            <p className="row-start-6">Jum</p>
          </div>
          {weeks.map((week, index) => (
            <Fragment key={week[0]}>
              {/* Tanpa lebar, supaya kolomnya tidak ikut melebar */}
              <p
                aria-hidden
                style={{ gridColumn: index + 2 }}
                className="row-start-1 w-0 whitespace-nowrap"
              >
                {index > 0 &&
                  monthOf(week[0]) !== monthOf(weeks[index - 1][0]) &&
                  dateText(week[0]).split(" ")[1].slice(0, 3)}
              </p>
              {week.map((date, day) => {
                const count = counts.get(date) ?? 0;
                const isSelected = date === selected;
                const year =
                  date.slice(0, 4) === today.slice(0, 4)
                    ? undefined
                    : "numeric";
                return (
                  <button
                    key={date}
                    type="button"
                    data-date={date}
                    aria-label={`${countText(count)} pada ${dateText(date, year)}`}
                    aria-expanded={isSelected}
                    tabIndex={date === tabStop ? 0 : -1}
                    onFocus={() => setTabStop(date)}
                    onClick={() => setSelected(isSelected ? null : date)}
                    style={{ gridColumn: index + 2, gridRow: day + 2 }}
                    className={`relative aspect-square w-full cursor-pointer rounded-[3px] outline-ink after:pointer-events-none after:absolute after:bottom-[calc(100%+6px)] after:z-10 after:hidden after:whitespace-nowrap after:rounded-control after:bg-ink after:px-3 after:py-2 after:font-bold after:text-panel after:content-[attr(aria-label)] hover:outline-2 hover:after:block focus-visible:after:block ${levels[Math.min(count, 4)]} ${index < weeks.length / 2 ? "after:left-0" : "after:right-0"} ${isSelected ? "outline-2" : selected ? "not-hover:not-focus-visible:opacity-40" : ""}`}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <p className="text-ink-muted text-small">
        {activities.length
          ? "Yang dihitung: menyimpan lowongan, melamar, dan mengubah status. Klik satu kotak untuk melihat rinciannya."
          : "Kotaknya terisi setiap kali kamu menyimpan lowongan, melamar, atau mengubah status."}
      </p>
      {selected && (
        <DayDetail
          date={selected}
          activities={activities.filter(({ date }) => date === selected)}
          onClose={() => {
            focusDay(selected);
            setSelected(null);
          }}
        />
      )}
    </section>
  );
}
