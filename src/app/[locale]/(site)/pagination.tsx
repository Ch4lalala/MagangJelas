import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { type JobQuery, jobListHref } from "@/lib/job-query";

const box =
  "flex h-11 min-w-11 items-center justify-center rounded-control border";

function nearbyPages(page: number, pageCount: number) {
  const start = Math.max(1, Math.min(page - 1, pageCount - 2));
  return [...new Set([1, start, start + 1, start + 2, pageCount])].filter(
    (number) => number <= pageCount,
  );
}

export function Pagination({
  query,
  page,
  pageCount,
  children,
}: {
  query: JobQuery;
  page: number;
  pageCount: number;
  children: ReactNode;
}) {
  const t = useTranslations("Jobs");

  const step = (target: number, label: string) =>
    target >= 1 && target <= pageCount ? (
      <Link
        href={jobListHref({ ...query, halaman: target })}
        className={`${box} border-stone bg-panel px-3.5 font-bold`}
      >
        {label}
      </Link>
    ) : (
      <span className="flex h-11 items-center px-3.5 text-ink-muted">
        {label}
      </span>
    );

  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
      <p className="text-ink-muted">{children}</p>
      <nav
        aria-label={t("pages")}
        className="flex flex-wrap items-center gap-1.5"
      >
        {step(page - 1, t("previous"))}
        {nearbyPages(page, pageCount).map((number, index, numbers) => (
          <span key={number} className="contents">
            {number - (numbers[index - 1] ?? 0) > 1 && (
              <span aria-hidden className="w-7 text-center text-ink-muted">
                …
              </span>
            )}
            <Link
              href={jobListHref({ ...query, halaman: number })}
              aria-label={t("page", { page: number })}
              aria-current={number === page ? "page" : undefined}
              className={`${box} ${number === page ? "border-ink bg-ink font-bold text-panel" : "border-stone bg-panel"}`}
            >
              {number}
            </Link>
          </span>
        ))}
        {step(page + 1, t("next"))}
      </nav>
    </div>
  );
}
