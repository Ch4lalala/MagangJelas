"use client";

import {
  IconApps,
  IconArrowsSort,
  IconBuilding,
  IconCalendar,
  IconCash,
  IconCheck,
  IconClock,
  IconCode,
  IconMapPin,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import {
  type ComponentProps,
  type ReactNode,
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import type { FilterOptions } from "@/db/jobs";
import { Link, useRouter } from "@/i18n/navigation";
import {
  isFiltered,
  type JobQuery,
  jobListHref,
  jobQueryParams,
  reset,
  resetAll,
  sorts,
  toggle,
} from "@/lib/job-query";
import { FilterMenu } from "./filter-menu";

const CITY_SEARCH_FROM = 9;

const icons = {
  posisi: IconCode,
  mode: IconBuilding,
  kota: IconMapPin,
  tayang: IconClock,
  bayaran: IconCash,
  lama: IconCalendar,
};

const row =
  "flex items-center gap-2.5 max-lg:-m-1 max-lg:overflow-x-auto max-lg:p-1 lg:flex-wrap";
const optionStyle =
  "group flex min-h-11 items-center gap-3 rounded-control px-3 py-2.5 hover:bg-page aria-checked:font-bold aria-[current]:font-bold";

const closeMenu = (element: Element) =>
  element.closest<HTMLElement>("[popover]")?.hidePopover();

export function FilterBar({
  query: savedQuery,
  options,
  children,
}: {
  query: JobQuery;
  options: FilterOptions;
  children: ReactNode;
}) {
  const t = useTranslations("Filters");
  const router = useRouter();
  // Pilihan langsung terlihat, dan klik berikutnya tidak menghapus klik yang masih dimuat
  const [query, setQuery] = useOptimistic(savedQuery);

  const show = (next: JobQuery) =>
    startTransition(() => {
      setQuery(next);
      router.push(jobListHref(next), { scroll: false });
    });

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

  const menu = (group: keyof typeof icons) => {
    const Icon = icons[group];
    const chosen = query[group];
    const isSingle = group === "tayang";
    const labelOf = (value: string) =>
      group === "kota" ? value : t(`options.${group}.${value}`);
    const listed = options[group].map(({ value }) => value);
    const missing = chosen
      .filter((value) => !listed.includes(value))
      .map((value) => ({ value, count: 0 }));

    return (
      <FilterMenu
        id={`filter-${group}`}
        icon={<Icon size={20} aria-hidden />}
        label={t(group)}
        value={
          chosen.length > 1
            ? t("andMore", {
                first: labelOf(chosen[0]),
                count: chosen.length - 1,
              })
            : chosen.map(labelOf)[0]
        }
        className={group === "posisi" ? "sm:w-[520px]" : ""}
        resetLink={
          chosen.length > 0 && (
            <Link
              {...link(reset(query, group))}
              aria-label={t("resetGroup", { group: t(group) })}
              className="-my-3 py-3 text-ink underline min-w-11 text-right"
            >
              {t("reset")}
            </Link>
          )
        }
      >
        <OptionList
          options={[...options[group], ...missing].map((option) => ({
            ...option,
            label: labelOf(option.value),
          }))}
          searchLabel={
            group === "kota" && options.kota.length >= CITY_SEARCH_FROM
              ? t("searchCity")
              : undefined
          }
          className={
            group === "posisi" ? "sm:grid sm:grid-flow-col sm:grid-rows-6" : ""
          }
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
        {group === "kota" && (
          <p className="border-line border-t px-3 py-2.5 text-ink-muted text-small">
            {t("cityNote")}
          </p>
        )}
      </FilterMenu>
    );
  };

  const isHidingBoards = query.loker.length > 0;

  return (
    <div className="mt-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-7">
        <SearchBox query={query} onSearch={show} clearLink={link} />
        {isFiltered(query) ? (
          <Link
            {...link(resetAll(query))}
            className="flex h-11 items-center rounded-control"
          >
            {t("resetAll")}
          </Link>
        ) : (
          <span className="flex h-11 items-center text-stone-dark">
            {t("resetAll")}
          </span>
        )}
      </div>
      <div className={row}>
        <FilterMenu
          id="sort-menu"
          icon={<IconArrowsSort size={20} aria-hidden />}
          label={t("sort")}
          value={t(`sortBy.${query.urut}`)}
          isSort
        >
          <ul>
            {sorts.map((urut) => (
              <li key={urut}>
                <Link
                  {...link({ ...query, urut, halaman: 1 })}
                  onClick={(event) => closeMenu(event.currentTarget)}
                  aria-current={urut === query.urut || undefined}
                  className={optionStyle}
                >
                  <RadioMark />
                  {t(`sortBy.${urut}`)}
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
          {menu("bayaran")}
          {menu("lama")}
          <Link
            {...link(toggle(query, "loker", "sembunyi"))}
            role="switch"
            aria-checked={isHidingBoards}
            className={`flex h-11 shrink-0 items-center gap-2.5 rounded-pill border pr-3 pl-4 ${isHidingBoards ? "border-cream bg-cream" : "border-stone bg-panel"}`}
          >
            <IconApps size={20} aria-hidden className="text-ink-muted" />
            {t("hideJobBoards")}
            <span
              aria-hidden
              className={`flex w-[42px] rounded-pill p-[3px] ${isHidingBoards ? "justify-end bg-ink" : "bg-stone-dark"}`}
            >
              <span className="size-[18px] rounded-full bg-panel" />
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
  const t = useTranslations("Filters");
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
        className="flex h-13 items-center rounded-[10px] border-[1.5px] border-field bg-panel focus-within:border-ink"
      >
        <button
          type="submit"
          aria-label={t("search")}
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
          aria-label={t("searchLabel")}
          placeholder={t("searchLabel")}
          className="h-full min-w-0 flex-1 outline-none placeholder:text-ink-muted placeholder:opacity-100"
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
            aria-label={t("clearSearch")}
            className="flex h-full items-center rounded-[10px] px-[17px]"
          >
            <IconX size={20} aria-hidden />
          </Link>
        )}
      </form>
    </search>
  );
}

type Option = { value: string; label: string; count: number };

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
            <li key={option.value}>{children(option)}</li>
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
