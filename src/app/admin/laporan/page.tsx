import { IconFlag } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { listReportedJobs } from "@/db/admin";
import { requireAdmin } from "@/lib/auth";
import { agoText, reportReasonText } from "@/lib/job-text";
import { AdminHeader } from "../admin-header";
import { ReviewedJob, ReviewList } from "../review-list";
import { ReportActions } from "./report-actions";

export default async function ReportsPage({
  searchParams,
}: PageProps<"/admin/laporan">) {
  await requireAdmin();
  const { lowongan } = await searchParams;
  const items = await listReportedJobs();
  const now = new Date();
  const selected =
    items.find(({ job }) => String(job.id) === lowongan) ?? items[0];

  return (
    <>
      <AdminHeader current="/admin/laporan" />
      <main className="flex flex-col gap-8 px-4 py-8 lg:flex-row lg:items-start lg:px-10">
        {selected ? (
          <>
            <ReviewList
              title={`${items.length.toLocaleString("id")} lowongan dilaporkan`}
              path="/admin/laporan"
              items={items.map(({ reports, ...item }) => ({
                ...item,
                note: `${reports.length} laporan. ${[...new Set(reports.map(({ reason }) => reportReasonText[reason]))].join(", ")}`,
              }))}
              selectedId={selected.job.id}
            />
            <section className="flex min-w-0 flex-1 flex-col gap-5">
              <ReviewedJob
                {...selected}
                note={
                  selected.job.status === "hidden"
                    ? "Sedang disembunyikan"
                    : "Masih tampil di web"
                }
              />
              <ul className="border-ink border-t-3 bg-panel pt-[3px]">
                {selected.reports.map(({ id, reason, note, createdAt }) => (
                  <li
                    key={id}
                    className="flex flex-wrap items-center gap-x-4 border-line border-b px-5 py-3 sm:flex-nowrap"
                  >
                    <strong className="flex-1 sm:w-[190px] sm:flex-none">
                      {reportReasonText[reason]}
                    </strong>
                    <p className="order-last w-full min-w-0 wrap-anywhere sm:order-none sm:w-auto sm:flex-1">
                      {note ? `“${note}”` : "Tanpa keterangan"}
                    </p>
                    <strong className="inline-block text-ink-muted first-letter:uppercase">
                      {agoText(createdAt, now)}
                    </strong>
                  </li>
                ))}
              </ul>
              <ReportActions
                key={selected.job.id}
                jobId={selected.job.id}
                lastSeenReportId={Math.max(
                  ...selected.reports.map(({ id }) => id),
                )}
                isHidden={selected.job.status === "hidden"}
              />
            </section>
          </>
        ) : (
          <div className="flex-1">
            <EmptyState
              titleAs="h1"
              icon={<IconFlag size={30} aria-hidden />}
              title="Tidak ada laporan baru"
              text="Laporan dari halaman lowongan muncul di sini."
            />
          </div>
        )}
      </main>
    </>
  );
}
