"use client";

import {
  IconArrowsSort,
  IconBuilding,
  IconCalendar,
  IconCheck,
  IconClock,
  IconCode,
  IconMapPin,
  IconSchool,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ComponentProps,
  type ReactNode,
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import linkedInLogo from "@/../design/logo/linkedin.png";
import type { FilterOptions } from "@/db/jobs";
import {
  choices,
  groups as filterGroups,
  isFiltered,
  type JobQuery,
  jobListHref,
  jobQueryParams,
  reset,
  resetAll,
  type Sort,
  shownSort,
  toggle,
} from "@/lib/job-query";
import { applicantText, roleGroupText, workModeText } from "@/lib/job-text";
import { track } from "@/lib/track";
import { FilterMenu } from "./filter-menu";

const CITY_SEARCH_FROM = 9;

export const groups = {
  posisi: { Icon: IconCode, label: "Posisi" },
  mode: { Icon: IconBuilding, label: "Mode kerja" },
  kota: { Icon: IconMapPin, label: "Kota" },
  tayang: { Icon: IconClock, label: "Tayang" },
  lama: { Icon: IconCalendar, label: "Lama magang" },
  peserta: { Icon: IconSchool, label: "Peserta" },
};

export const optionLabels: Record<string, Record<string, string>> = {
  posisi: roleGroupText,
  mode: workModeText,
  tayang: {
    1: "24 jam terakhir",
    7: "7 hari terakhir",
    30: "30 hari terakhir",
  },
  lama: {
    "sampai-3": "Sampai 3 bulan",
    "4-6": "4–6 bulan",
    "lebih-6": "Lebih dari 6 bulan",
  },
  peserta: applicantText,
};

const sortLabels = {
  cocok: "Paling cocok",
  terbaru: "Terbaru",
  tutup: "Tanggal tutup",
};

const row =
  "flex items-center gap-2.5 max-lg:-m-1 max-lg:overflow-x-auto max-lg:p-1 lg:flex-wrap";
const optionStyle =
  "group flex min-h-11 items-center gap-3 rounded-control px-3 py-2.5 hover:bg-page aria-checked:font-bold aria-[current]:font-bold";

const closeMenu = (element: Element) =>
  element.closest<HTMLElement>("[popover]")?.hidePopover();

export function FilterBar({
  query: savedQuery,
  sortOptions,
  options,
  alertLinks,
  children,
}: {
  query: JobQuery;
  sortOptions: readonly Sort[];
  options?: FilterOptions;
  alertLinks: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  // Pilihan langsung terlihat, dan klik berikutnya tidak menghapus klik yang masih dimuat
  const [query, setQuery] = useOptimistic(savedQuery);

  const show = (next: JobQuery) => {
    if (next.cari && next.cari !== query.cari) track("pencarian dipakai");
    for (const group of filterGroups) {
      if (next[group].some((value) => !query[group].includes(value))) {
        track("saringan dipakai", { saringan: group });
      }
    }
    startTransition(() => {
      setQuery(next);
      router.push(jobListHref(next), { scroll: false });
    });
  };

  const link = (next: JobQuery) =>
    ({
      href: jobListHref(next),
      prefetch: false,
      scroll: false,
      onNavigate: (event) => {
        event.preventDefault();
        show(next);
      },
      onKeyDown: (event) => {
        if (event.key !== " ") return;
        event.preventDefault();
        event.currentTarget.click();
      },
    }) satisfies ComponentProps<typeof Link>;

  const menu = (group: keyof typeof groups) => {
    const { Icon, label: groupLabel } = groups[group];
    const chosen = query[group];
    const isSingle = group === "tayang";
    const labelOf = (value: string) => optionLabels[group]?.[value] ?? value;
    // Tanpa options, daftarnya gagal dimuat: pilihannya tetap ada, angkanya tidak
    const listed: { value: string; count?: number }[] =
      options?.[group] ??
      (group === "kota" ? [] : choices[group]).map((value) => ({ value }));
    const missing = chosen
      .filter((value) => !listed.some((option) => option.value === value))
      .map((value) => ({ value, count: options && 0 }));
    const all = [...listed, ...missing].map((option) => ({
      ...option,
      label: labelOf(option.value),
      isHidden: option.count === 0 && !chosen.includes(option.value),
    }));
    const shownCount = all.filter(({ isHidden }) => !isHidden).length;

    return (
      <FilterMenu
        id={`filter-${group}`}
        icon={<Icon size={20} aria-hidden />}
        label={groupLabel}
        value={
          chosen.length > 1
            ? `${labelOf(chosen[0])} +${chosen.length - 1}`
            : chosen.map(labelOf)[0]
        }
        className={group === "posisi" ? "sm:w-[520px]" : ""}
        resetLink={
          chosen.length > 0 && (
            <Link
              {...link(reset(query, group))}
              aria-label={`Reset ${groupLabel}`}
              className="-my-3 py-3 text-ink underline min-w-11 text-right"
            >
              Reset
            </Link>
          )
        }
      >
        <OptionList
          options={all}
          searchLabel={
            group === "kota" && shownCount >= CITY_SEARCH_FROM
              ? "Cari kota"
              : undefined
          }
          className={group === "posisi" ? "sm:columns-2" : ""}
        >
          {({ value, label, count }) => (
            <Link
              {...link(
                isSingle
                  ? { ...query, [group]: [value], halaman: 1 }
                  : toggle(query, group, value),
              )}
              {...(isSingle
                ? {
                    "aria-current": chosen.includes(value) || undefined,
                    onClick: (event) => closeMenu(event.currentTarget),
                  }
                : { role: "checkbox", "aria-checked": chosen.includes(value) })}
              className={optionStyle}
            >
              {isSingle ? <RadioMark /> : <CheckMark />}
              <span className="min-w-0 flex-1 break-words">{label}</span>
              <span className="font-normal text-ink-muted">{count}</span>
            </Link>
          )}
        </OptionList>
        {shownCount === 0 && group !== "kota" && (
          <p className="px-3 py-2.5 text-ink-muted text-small in-data-semua:hidden">
            Belum ada lowongan untuk pilihan ini.
          </p>
        )}
        {group === "kota" && (
          <p className="border-line border-t px-3 py-2.5 text-ink-muted text-small">
            Hanya kota yang sedang punya lowongan.
          </p>
        )}
      </FilterMenu>
    );
  };

  const chosenSort = shownSort(query, sortOptions);
  const isHidingLinkedIn = query.loker.length > 0;

  return (
    <div id="saringan" className="mt-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-7 max-sm:justify-between max-sm:gap-x-2">
        <SearchBox query={query} onSearch={show} clearLink={link} />
        {alertLinks}
        {isFiltered(query) ? (
          <Link
            {...link(resetAll(query))}
            className="flex h-11 items-center rounded-control"
          >
            Reset semua
          </Link>
        ) : (
          <span className="flex h-11 items-center text-stone-dark">
            Reset semua
          </span>
        )}
      </div>
      <div className={row}>
        <FilterMenu
          id="sort-menu"
          icon={<IconArrowsSort size={20} aria-hidden />}
          label="Urutkan"
          value={sortLabels[chosenSort]}
          isSort
        >
          <ul>
            {sortOptions.map((sort) => (
              <li key={sort}>
                <Link
                  {...link({
                    ...query,
                    urut: sort === sortOptions[0] ? undefined : sort,
                    halaman: 1,
                  })}
                  onClick={(event) => closeMenu(event.currentTarget)}
                  aria-current={sort === chosenSort || undefined}
                  className={optionStyle}
                >
                  <RadioMark />
                  {sortLabels[sort]}
                </Link>
              </li>
            ))}
          </ul>
        </FilterMenu>
        {menu("posisi")}
        {menu("mode")}
        {menu("kota")}
        {menu("tayang")}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 border-stone border-b pb-[18px]">
        <div className={`${row} max-lg:w-[calc(100%+0.5rem)]`}>
          {menu("lama")}
          {menu("peserta")}
          <Link
            {...link(toggle(query, "loker", "sembunyi"))}
            role="switch"
            aria-checked={isHidingLinkedIn}
            className={`group flex h-11 shrink-0 items-center gap-2.5 rounded-pill border pr-3 pl-4 ${isHidingLinkedIn ? "border-cream bg-cream" : "border-stone bg-panel"}`}
          >
            <Image
              src={linkedInLogo}
              alt=""
              height={20}
              className="h-5 w-auto"
            />
            Tanpa LinkedIn
            <span
              aria-hidden
              className={`switch flex w-[42px] rounded-pill p-[3px] ${isHidingLinkedIn ? "bg-ink before:grow" : "bg-stone-dark"}`}
            >
              <span className="h-[18px] w-[18px] rounded-full bg-panel transition-[width] duration-press ease-out motion-safe:group-active:w-[25px]" />
            </span>
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}

function SearchBox({
  query,
  onSearch,
  clearLink,
}: {
  query: JobQuery;
  onSearch: (next: JobQuery) => void;
  clearLink: (next: JobQuery) => ComponentProps<typeof Link>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const shownSearch = useRef(query.cari);
  // Tidak memakai value, supaya ketikan sebelum JavaScript selesai dimuat tidak hilang
  useEffect(() => {
    if (!input.current || shownSearch.current === query.cari) return;
    shownSearch.current = query.cari;
    input.current.value = query.cari;
  }, [query.cari]);
  const { cari: _, ...otherParams } = jobQueryParams({ ...query, halaman: 1 });

  return (
    <search className="min-w-0 flex-1 max-md:basis-full">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const cari = input.current?.value.trim() ?? "";
          onSearch({ ...query, cari, halaman: 1 });
        }}
        className="flex h-13 items-center rounded-[10px] border-[1.5px] border-field bg-panel has-[input:focus]:border-ink has-[input:focus]:outline-1 has-[input:focus]:outline-ink"
      >
        <button
          type="submit"
          aria-label="Cari"
          className="flex h-full cursor-pointer items-center rounded-[10px] pr-3 pl-[17px] text-ink-muted"
        >
          <IconSearch size={20} aria-hidden />
        </button>
        <input
          ref={input}
          name="cari"
          defaultValue={query.cari}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          aria-label="Cari posisi atau perusahaan"
          placeholder="Cari posisi atau perusahaan"
          className="h-full min-w-0 flex-1 outline-none! placeholder:text-ink-muted placeholder:opacity-100"
        />
        {Object.entries(otherParams).flatMap(([name, value]) =>
          [value]
            .flat()
            .map((item) => (
              <input
                key={`${name}=${item}`}
                type="hidden"
                name={name}
                value={item}
              />
            )),
        )}
        {query.cari && (
          <Link
            {...clearLink({ ...query, cari: "", halaman: 1 })}
            aria-label="Kosongkan pencarian"
            className="flex h-full items-center rounded-[10px] px-[17px]"
          >
            <IconX size={20} aria-hidden />
          </Link>
        )}
      </form>
    </search>
  );
}

type Option = {
  value: string;
  label: string;
  count?: number;
  isHidden: boolean;
};

function OptionList({
  options,
  searchLabel,
  className,
  children,
}: {
  options: Option[];
  searchLabel?: string;
  className: string;
  children: (option: Option) => ReactNode;
}) {
  const [text, setText] = useState("");
  const needle = text.trim().toLowerCase();

  return (
    <>
      {searchLabel && (
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={searchLabel}
          placeholder={searchLabel}
          className="mt-2 h-11 w-full rounded-control border border-field px-3 placeholder:text-ink-muted placeholder:opacity-100"
        />
      )}
      <ul className={className}>
        {options
          .filter(({ label }) => label.toLowerCase().includes(needle))
          .map((option) => (
            <li
              key={option.value}
              className={
                option.isHidden ? "hidden in-data-semua:list-item" : ""
              }
            >
              {children(option)}
            </li>
          ))}
      </ul>
    </>
  );
}

const RadioMark = () => (
  <span
    aria-hidden
    className="size-[22px] shrink-0 rounded-full border-[1.5px] border-field group-aria-[current]:border-[7px] group-aria-[current]:border-ink"
  />
);

const CheckMark = () => (
  <span
    aria-hidden
    className="flex size-[22px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] border-field text-transparent group-aria-checked:border-ink group-aria-checked:bg-ink group-aria-checked:text-panel"
  >
    <IconCheck size={16} />
  </span>
);
