"use client";

import Link from "next/link";
import { CompanyLogo } from "@/components/company-logo";
import type { companies } from "@/db/schema";
import { MAX_LOGO_BYTES } from "@/lib/logo-file";
import { submitCompany } from "../../actions";
import {
  buttonStyle,
  Checkbox,
  FieldError,
  TextArea,
  TextField,
} from "../../fields";
import { useAdminForm } from "../../use-admin-form";

export function CompanyForm({
  company,
  jobId,
}: {
  company?: typeof companies.$inferSelect;
  jobId: number | null;
}) {
  const { state, isPending, formProps } = useAdminForm(submitCompany);
  const errors = state?.fields ?? {};

  return (
    <form
      {...formProps}
      className="flex flex-col gap-4 rounded-card border border-line bg-panel p-4 sm:p-6"
    >
      {company && <input type="hidden" name="id" value={company.id} />}
      {jobId && <input type="hidden" name="jobId" value={jobId} />}
      <TextField
        label="Nama"
        name="name"
        maxLength={100}
        defaultValue={company?.name}
        error={errors.name}
      />
      <div id="logo" className="flex items-end gap-4">
        {company && <CompanyLogo name={company.name} path={company.logoPath} />}
        <TextField
          label="Logo (PNG, JPG, WebP, atau SVG, paling besar 500 KB)"
          name="logo"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          // Kiriman di atas 1 MB ditolak Next.js sebelum sampai ke pemeriksaan kita
          onChange={({ target }) =>
            target.setCustomValidity(
              (target.files?.[0]?.size ?? 0) > MAX_LOGO_BYTES
                ? "Gambarnya lebih besar dari 500 KB. Pilih yang lebih kecil."
                : "",
            )
          }
          error={errors.logo}
        />
      </div>
      <TextArea
        label="Penjelasan, dua atau tiga kalimat dari situs resminya"
        name="description"
        maxLength={600}
        defaultValue={company?.description ?? ""}
        error={errors.description}
      />
      <TextField
        label="Situs resmi"
        name="websiteUrl"
        inputMode="url"
        maxLength={2000}
        placeholder="Contoh: perusahaan.com"
        defaultValue={company?.websiteUrl ?? ""}
        error={errors.websiteUrl}
      />
      <TextField
        label="Halaman karier"
        name="careersUrl"
        inputMode="url"
        maxLength={2000}
        placeholder="Contoh: perusahaan.com/karier"
        defaultValue={company?.careersUrl ?? ""}
        error={errors.careersUrl}
      />
      <Checkbox
        name="isChecked"
        label="Halaman kariernya sudah saya cek hari ini"
      />
      <div role="alert" className="empty:hidden">
        <FieldError>{state?.message}</FieldError>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={isPending} className={buttonStyle.main}>
          Simpan
        </button>
        <Link
          href={jobId ? `/admin?lowongan=${jobId}` : "/admin/perusahaan"}
          className={buttonStyle.outline}
        >
          Batal
        </Link>
      </div>
    </form>
  );
}
