import { notFound } from "next/navigation";
import { getCompany } from "@/db/admin";
import { requireAdmin } from "@/lib/auth";
import { parseId } from "@/lib/job-input";
import { AdminHeader } from "../../admin-header";
import { CompanyForm } from "./company-form";

export default async function CompanyPage({
  params,
  searchParams,
}: PageProps<"/admin/perusahaan/[id]">) {
  await requireAdmin();
  const { id: segment } = await params;
  const isNew = segment === "tambah";
  const id = parseId(segment);
  const company = id ? await getCompany(id) : undefined;
  if (!isNew && !company) notFound();

  return (
    <>
      <AdminHeader current="/admin/perusahaan" />
      <main className="max-w-[720px] px-4 pt-8 pb-12 lg:px-10">
        <h1 className="mb-6 wrap-anywhere text-title">
          {company?.name ?? "Tambah perusahaan"}
        </h1>
        <CompanyForm
          company={company}
          jobId={parseId((await searchParams).lowongan)}
        />
      </main>
    </>
  );
}
