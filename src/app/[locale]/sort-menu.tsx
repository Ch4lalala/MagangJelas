import { IconArrowsSort, IconChevronDown } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { type Sort, sorts } from "@/db/jobs";
import { Link } from "@/i18n/navigation";
import { listHref } from "./list-href";

export function SortMenu({ selected }: { selected: Sort }) {
  const t = useTranslations("Jobs");

  return (
    <div>
      <button
        type="button"
        popoverTarget="sort-menu"
        className="flex h-11 cursor-pointer items-center gap-2 rounded-pill border border-stone bg-panel pr-3 pl-4"
      >
        <IconArrowsSort size={20} aria-hidden className="text-ink-muted" />
        {t("sort")}
        <span aria-hidden className="h-5 w-px bg-stone" />
        <strong className="font-bold">{t(`sortBy.${selected}`)}</strong>
        <IconChevronDown size={18} aria-hidden />
      </button>
      <div
        // Dibuat ulang setelah memilih, supaya menunya tertutup
        key={selected}
        id="sort-menu"
        popover="auto"
        className="w-[290px] rounded-card border border-stone bg-panel p-2 text-ink shadow-[0_8px_24px] shadow-ink/14 supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:mt-2 supports-[position-area:bottom]:[position-area:bottom_span-right]"
      >
        <p className="border-line border-b px-3 pt-2 pb-3 font-bold text-ink-muted text-small">
          {t("sort")}
        </p>
        <ul>
          {sorts.map((sort) => (
            <li key={sort}>
              <Link
                href={listHref(sort)}
                aria-current={sort === selected || undefined}
                className="group flex items-center gap-3 rounded-control px-3 py-2.5 hover:bg-page aria-[current]:font-bold"
              >
                <span
                  aria-hidden
                  className="size-[22px] rounded-full border-[1.5px] border-field group-aria-[current]:border-[7px] group-aria-[current]:border-ink"
                />
                {t(`sortBy.${sort}`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
