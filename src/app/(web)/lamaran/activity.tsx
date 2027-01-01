"use client";

import {
  IconBookmark,
  IconCheck,
  IconChecklist,
  IconChevronDown,
  IconLayoutKanban,
  IconX,
} from "@tabler/icons-react";
import Link from "next/link";
import {
  Fragment,
  type KeyboardEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CompanyLogo } from "@/components/company-logo";
import { rowOf, weeksOf, yearsWith } from "@/lib/activity-year";
import { type Stage, stageText } from "@/lib/application-stage";
import { dateText } from "@/lib/job-text";
import { addDays } from "@/lib/wib";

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

function YearMenu({
  years,
  year,
  onChange,
}: {
  years: string[];
  year: string;
  onChange: (year: string) => void;
}) {
  const menu = useRef<HTMLDivElement>(null);

  return (
    <div>
      <button
        type="button"
        popoverTarget="tahun-aktivitas"
        aria-label={`Tahun aktivitas: ${year}`}
        className="relative flex h-[34px] cursor-pointer items-center gap-1.5 rounded-pill border border-stone pr-2.5 pl-3.5 font-bold after:absolute after:inset-x-0 after:-inset-y-[6px] has-[+:popover-open]:border-ink"
      >
        {year}
        <IconChevronDown size={18} aria-hidden className="dropdown-arrow" />
      </button>
      <div
        ref={menu}
        id="tahun-aktivitas"
        popover="auto"
        className="dropdown w-[140px] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:my-2 supports-[position-area:bottom]:max-h-[max(15rem,100%-1rem)] supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-block]"
      >
        <div className="rounded-card border border-stone bg-panel p-2 text-ink shadow-[0_8px_24px] shadow-ink/14">
          {years.map((option) => (
            <button
              key={option}
              type="button"
              aria-current={option === year || undefined}
              onClick={() => {
                menu.current?.hidePopover();
                onChange(option);
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-control py-[7px] pr-2.5 pl-3 hover:bg-page aria-[current]:bg-cream aria-[current]:font-bold pointer-coarse:py-2.5"
            >
              {option}
              {option === year && <IconCheck size={18} aria-hidden />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ActivityGrid({
  today,
  activities,
}: {
  today: string;
  activities: Activity[];
}) {
  const years = yearsWith(
    activities.map(({ date }) => date),
    today,
  );
  const lastDayOf = (year: string) =>
    year === today.slice(0, 4) ? today : `${year}-12-31`;
  const [year, setYear] = useState(years[0]);
  const [selected, setSelected] = useState<string | null>(null);
  const lastDay = lastDayOf(year);
  // Hanya satu kotak yang masuk urutan Tab, sisanya dicapai dengan panah
  const [tabStop, setTabStop] = useState(lastDay);
  const box = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  // Di layar sempit, hari terakhirnya yang terlihat lebih dulu
  useLayoutEffect(() => {
    const day = grid.current?.querySelector<HTMLElement>(
      `[data-date="${lastDay}"]`,
    );
    if (!box.current || !day) return;
    box.current.scrollLeft =
      day.offsetLeft + 3 * day.offsetWidth - box.current.clientWidth;
  }, [lastDay]);

  const counts = new Map<string, number>();
  for (const { date } of activities) {
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  const total = activities.filter(({ date }) => date.startsWith(year)).length;
  const weeks = weeksOf(year);
  const yearStyle = year === today.slice(0, 4) ? undefined : "numeric";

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
      <div className="flex min-h-[34px] items-center gap-4">
        <h2 className="flex-1 text-subtitle">
          {total
            ? `${total} aktivitas di ${year}`
            : `Belum ada aktivitas di ${year}`}
        </h2>
        {years.length > 1 && (
          <YearMenu
            years={years}
            year={year}
            onChange={(next) => {
              setYear(next);
              setSelected(null);
              setTabStop(lastDayOf(next));
            }}
          />
        )}
      </div>
      {/* Ruang di atasnya untuk keterangan kotak, di kanannya untuk nama bulan terakhir */}
      <div
        ref={box}
        className="relative -mt-5 -mr-5 -mb-1 overflow-x-auto pt-5 pr-5 pb-1 text-ink-muted text-small"
      >
        {/* biome-ignore lint/a11y/useSemanticElements: kumpulan tombol, bukan isian formulir */}
        <div
          ref={grid}
          role="group"
          aria-label="Aktivitas per hari"
          onKeyDown={moveFocus}
          style={{
            gridTemplateColumns: `max-content repeat(${weeks.length}, minmax(12px, 1fr))`,
          }}
          className="grid w-full min-w-min grid-rows-[20px_repeat(7,auto)] gap-[clamp(3px,.25vw,6px)]"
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
                {(index === 0 ||
                  monthOf(week[0]) !== monthOf(weeks[index - 1][0])) &&
                  dateText(week[0]).split(" ")[1].slice(0, 3)}
              </p>
              {week.map((date) => {
                const place = {
                  gridColumn: index + 2,
                  gridRow: rowOf(date) + 2,
                };
                if (date > today) {
                  return (
                    <span
                      key={date}
                      style={place}
                      className="aspect-square rounded-[3px] border border-line"
                    />
                  );
                }
                const count = counts.get(date) ?? 0;
                const isSelected = date === selected;
                return (
                  <button
                    key={date}
                    type="button"
                    data-date={date}
                    aria-label={`${countText(count)} pada ${dateText(date, yearStyle)}`}
                    aria-expanded={isSelected}
                    tabIndex={date === tabStop ? 0 : -1}
                    onFocus={() => setTabStop(date)}
                    onClick={() => setSelected(isSelected ? null : date)}
                    style={place}
                    className={`relative aspect-square w-full cursor-pointer rounded-[3px] outline-ink after:pointer-events-none after:absolute after:bottom-[calc(100%+6px)] after:z-10 after:hidden after:whitespace-nowrap after:rounded-control after:bg-ink after:px-3 after:py-2 after:font-bold after:text-panel after:content-[attr(aria-label)] hover:outline-2 hover:after:block focus-visible:after:block ${levels[Math.min(count, 4)]} ${index < weeks.length / 2 ? "after:left-0" : "after:right-0"} ${isSelected ? "outline-2" : selected ? "not-hover:not-focus-visible:opacity-40" : ""}`}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-ink-muted text-small">
        <p className="flex-1 basis-60">
          {total
            ? "Yang dihitung: menyimpan lowongan, melamar, dan mengubah status. Klik satu kotak untuk melihat rinciannya."
            : "Kotaknya terisi setiap kali kamu menyimpan lowongan, melamar, atau mengubah status."}
        </p>
        <p className="flex items-center gap-1">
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
