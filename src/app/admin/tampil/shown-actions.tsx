"use client";

import Link from "next/link";
import { submitVisibility } from "../actions";
import { buttonStyle, FieldError } from "../fields";
import { useAdminForm } from "../use-admin-form";

export function ShownActions({
  jobId,
  isHidden,
}: {
  jobId: number;
  isHidden: boolean;
}) {
  const { state, isPending, formProps } = useAdminForm(submitVisibility);

  return (
    <form {...formProps} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={jobId} />
      <p className="text-ink-muted">
        {isHidden
          ? "Pengunjung tidak bisa membukanya sampai kamu menampilkannya lagi."
          : "Perubahannya langsung terlihat pengunjung. Yang ditarik bisa ditampilkan lagi."}
      </p>
      <div role="alert" className="empty:hidden">
        <FieldError>{state?.message}</FieldError>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href={`/admin/lowongan/${jobId}`} className={buttonStyle.main}>
          Ubah isi
        </Link>
        <button
          type="submit"
          name="decision"
          value={isHidden ? "show" : "hide"}
          disabled={isPending}
          className={buttonStyle.outline}
        >
          {isHidden ? "Tampilkan lagi" : "Tarik dari web"}
        </button>
      </div>
    </form>
  );
}
