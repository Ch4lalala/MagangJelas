import { IconChecks } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { listShownJobs } from "@/db/admin";
import { requireAdmin } from "@/lib/auth";
import { AdminHeader } from "../admin-header";
import { ReviewedJob, ReviewList } from "../review-list";
import { ShownActions } from "./shown-actions";

export default async function ShownJobsPage({
  searchParams,
}: PageProps<"/admin/tampil">) {
  await requireAdmin();
  const { lowongan } = await searchParams;
  const items = (await listShownJobs()).map((item) => ({
    ...item,
    note:
      item.job.status === "hidden"
        ? "Sedang disembunyikan"
        : "Masih tampil di web",
  }));
  const selected =
    items.find(({ job }) => String(job.id) === lowongan) ?? items[0];

  return (
    <>
      <AdminHeader current="/admin/tampil" />
      <main className="flex flex-col gap-8 px-4 py-8 lg:flex-row lg:items-start lg:px-10">
        {selected ? (
          <>
            <ReviewList
              title={`${items.filter(({ job }) => job.status === "published").length.toLocaleString("id")} lowongan tampil`}
              path="/admin/tampil"
              items={items}
              selectedId={selected.job.id}
            />
            <section className="flex min-w-0 flex-1 flex-col gap-5">
              <ReviewedJob {...selected} canChangeLogo />
              <ShownActions
                key={`${selected.job.id}-${selected.job.status}`}
                jobId={selected.job.id}
                isHidden={selected.job.status === "hidden"}
              />
            </section>
          </>
        ) : (
          <div className="flex-1">
            <EmptyState
              titleAs="h1"
              icon={<IconChecks size={30} aria-hidden />}
              title="Belum ada lowongan yang tampil"
              text="Lowongan yang kamu setujui di Antrean muncul di sini."
            />
          </div>
        )}
      </main>
    </>
  );
}
