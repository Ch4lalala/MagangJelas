import { IconSearch } from "@tabler/icons-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { JobCard } from "@/components/job-card";
import { listOpenJobs } from "@/db/jobs";
import { Link } from "@/i18n/navigation";
import {
  isFiltered,
  jobListHref,
  parseJobQuery,
  resetAll,
} from "@/lib/job-query";
import { FilterBar } from "./filter-bar";
import { Pagination } from "./pagination";

export default async function JobsPage({
  searchParams,
}: PageProps<"/[locale]">) {
  const query = parseJobQuery(await searchParams);
  const { items, options, total, page, pageCount, offset } =
    await listOpenJobs(query);
  const t = await getTranslations("Jobs");
  const { Filters } = await getMessages();
  const now = new Date();

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        {t("title")}
      </h1>
      <p className="mt-2.5 text-ink-muted">{t("subtitle")}</p>
      <NextIntlClientProvider messages={{ Filters }}>
        <FilterBar query={query} options={options}>
          <p
            role="status"
            className="min-w-0 flex-1 break-words text-[32px]/9 font-extrabold tracking-tight lg:text-right lg:text-screen"
          >
            {t.rich(query.cari ? "resultsFor" : "results", {
              total,
              search: query.cari,
              label: (chunks) => (
                <span className="ml-1 text-ink-muted text-subtitle">
                  {chunks}
                </span>
              ),
            })}
          </p>
        </FilterBar>
      </NextIntlClientProvider>
      <div className="mt-5">
        {total === 0 && !isFiltered(query) && (
          <EmptyState
            icon={<IconSearch size={30} aria-hidden />}
            title={t("noneOpen")}
            text={t("noneOpenHint")}
          />
        )}
        {total === 0 && isFiltered(query) && (
          <EmptyState
            icon={<IconSearch size={30} aria-hidden />}
            title={t("noMatch")}
            text={t("noMatchHint")}
          >
            <Link
              href={jobListHref(resetAll(query))}
              className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
            >
              {t("resetAll")}
            </Link>
          </EmptyState>
        )}
        <ul className="grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((job) => (
            <li key={job.id} className="min-w-0">
              <JobCard job={job} now={now} />
            </li>
          ))}
        </ul>
      </div>
      {pageCount > 1 && (
        <Pagination query={query} page={page} pageCount={pageCount}>
          {t("showing", {
            from: offset + 1,
            to: offset + items.length,
            total,
          })}
        </Pagination>
      )}
    </main>
  );
}
