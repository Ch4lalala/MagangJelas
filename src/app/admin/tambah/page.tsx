import { listJobSuggestions } from "@/db/admin";
import { requireAdmin } from "@/lib/auth";
import { AdminHeader } from "../admin-header";
import { JobForm } from "../job-form";

export default async function AddJobPage() {
  await requireAdmin();

  return (
    <>
      <AdminHeader current="/admin/tambah" />
      <main className="px-4 pt-8 pb-12 lg:px-10">
        <h1 className="text-title">Tambah lowongan</h1>
        <p className="mt-1 mb-6 text-ink-muted">
          Setelah disimpan, lowongannya masuk ke Antrean untuk diperiksa.
        </p>
        <JobForm suggestions={await listJobSuggestions()} now={new Date()} />
      </main>
    </>
  );
}
