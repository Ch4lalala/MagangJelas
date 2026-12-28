import { IconSearch } from "@tabler/icons-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { JobCard } from "@/components/job-card";
import { listOpenJobs } from "@/db/jobs";
import {
  isFiltered,
  jobListHref,
  parseJobQuery,
  resetAll,
} from "@/lib/job-query";
import { FilterBar } from "./filter-bar";
import { Pagination } from "./pagination";

export default async function JobsPage({ searchParams }: PageProps<"/">) {
  const query = parseJobQuery(await searchParams);
  const { items, options, total, page, pageCount, offset } =
    await listOpenJobs(query);
  const filtered = isFiltered(query);
  const now = new Date();

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        Lowongan magang IT
      </h1>
      <p className="mt-2.5 text-ink-muted">
        Semuanya dibayar dan sudah dicek sebelum tampil.
      </p>
      <FilterBar query={query} options={options}>
        <p
          role="status"
          className="min-w-0 flex-1 break-words text-[32px]/9 font-extrabold tracking-tight lg:text-right lg:text-screen"
        >
          {total.toLocaleString("id")}{" "}
          <span className="ml-1 text-ink-muted text-subtitle">
            hasil{query.cari && ` untuk “${query.cari}”`}
          </span>
        </p>
      </FilterBar>
      <div className="mt-5">
        {total === 0 ? (
          <EmptyState
            icon={<IconSearch size={30} aria-hidden />}
            title={
              filtered
                ? "Belum ada lowongan yang pas"
                : "Belum ada lowongan yang buka"
            }
            text={
              filtered ? "Coba hapus sebagian saringan." : "Coba lagi besok."
            }
          >
            {filtered && (
              <Link
                href={jobListHref(resetAll(query))}
                className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
              >
                Reset semua
              </Link>
            )}
          </EmptyState>
        ) : (
          <ul className="grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((job) => (
              <li key={job.id} className="min-w-0">
                <JobCard job={job} now={now} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {pageCount > 1 && (
        <Pagination query={query} page={page} pageCount={pageCount}>
          Menampilkan {offset + 1}–{offset + items.length} dari{" "}
          {total.toLocaleString("id")}
        </Pagination>
      )}
    </main>
  );
}
