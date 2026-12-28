"use client";

import { submitMissingDecision } from "./actions";
import { buttonStyle, FieldError } from "./fields";
import { useAdminForm } from "./use-admin-form";

export function MissingActions({ jobId }: { jobId: number }) {
  const { state, isPending, formProps } = useAdminForm(submitMissingDecision);

  return (
    <form {...formProps} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={jobId} />
      <p>
        Lowongan ini mungkin sudah tutup, karena tidak ada lagi di halaman
        aslinya. Buka halamannya, lalu pilih.
      </p>
      <div role="alert" className="empty:hidden">
        <FieldError>{state?.message}</FieldError>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          name="decision"
          value="closed"
          disabled={isPending}
          className={buttonStyle.main}
        >
          Sudah tutup
        </button>
        <button
          type="submit"
          name="decision"
          value="open"
          disabled={isPending}
          className={buttonStyle.outline}
        >
          Masih buka
        </button>
      </div>
    </form>
  );
}
