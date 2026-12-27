import { getTranslations } from "next-intl/server";
import { JobCard } from "@/components/job-card";
import { listOpenJobs, sorts } from "@/db/jobs";
import { Pagination } from "./pagination";
import { SortMenu } from "./sort-menu";

export default async function JobsPage({
  searchParams,
}: PageProps<"/[locale]">) {
  const { urut, halaman } = await searchParams;
  const sort = sorts.find((option) => option === urut) ?? "terbaru";
  const requestedPage = Number(halaman);
  const { items, total, page, pageCount, offset } = await listOpenJobs(
    sort,
    Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
  );
  const t = await getTranslations("Jobs");
  const now = new Date();

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        {t("title")}
      </h1>
      <p className="mt-2.5 text-ink-muted">{t("subtitle")}</p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-stone border-b pb-[18px]">
        <SortMenu selected={sort} />
        <p className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
          {t.rich("results", {
            total,
            label: (chunks) => (
              <span className="ml-1 text-ink-muted text-subtitle">
                {chunks}
              </span>
            ),
          })}
        </p>
      </div>
      {total === 0 && <p className="mt-5">{t("empty")}</p>}
      <ul className="mt-5 grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((job) => (
          <li key={job.id} className="min-w-0">
            <JobCard job={job} now={now} />
          </li>
        ))}
      </ul>
      {pageCount > 1 && (
        <Pagination sort={sort} page={page} pageCount={pageCount}>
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
