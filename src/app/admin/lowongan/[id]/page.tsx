import { notFound } from "next/navigation";
import { getEditableJob, listJobSuggestions } from "@/db/admin";
import { requireAdmin } from "@/lib/auth";
import { parseId } from "@/lib/job-input";
import { AdminHeader } from "../../admin-header";
import { JobForm } from "../../job-form";

export default async function EditJobPage({
  params,
}: PageProps<"/admin/lowongan/[id]">) {
  await requireAdmin();
  const id = parseId((await params).id);
  const found = id && (await getEditableJob(id));
  if (!found) notFound();

  return (
    <>
      <AdminHeader
        current={found.job.status === "pending" ? "/admin" : "/admin/tampil"}
      />
      <main className="px-4 pt-8 pb-12 lg:px-10">
        <h1 className="mb-6 text-title">Ubah isi lowongan</h1>
        <JobForm
          job={{ ...found.job, companyName: found.company.name }}
          suggestions={await listJobSuggestions()}
          now={new Date()}
        />
      </main>
    </>
  );
}
