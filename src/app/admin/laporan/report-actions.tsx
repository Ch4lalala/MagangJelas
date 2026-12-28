"use client";

import { ActionDialog } from "../action-dialog";
import { submitDecision } from "../actions";
import { buttonStyle, FieldError } from "../fields";
import { useAdminForm } from "../use-admin-form";

export function ReportActions({
  jobId,
  lastSeenReportId,
  isHidden,
}: {
  jobId: number;
  lastSeenReportId: number;
  isHidden: boolean;
}) {
  const { state, isPending, formProps } = useAdminForm(submitDecision);

  return (
    <>
      <p className="text-ink-muted">
        {isHidden
          ? "Lowongannya tidak tampil sampai kamu memutuskan."
          : "Lowongannya tetap tampil sampai kamu memutuskan."}
      </p>
      <form id="decision" {...formProps} className="hidden">
        <input type="hidden" name="id" value={jobId} />
        <input type="hidden" name="lastSeenReportId" value={lastSeenReportId} />
      </form>
      <div role="alert" className="empty:hidden">
        <FieldError>{state?.message}</FieldError>
      </div>
      <div className="flex flex-wrap gap-3">
        {!isHidden && (
          <button
            type="submit"
            form="decision"
            name="decision"
            value="hide"
            disabled={isPending}
            className={buttonStyle.main}
          >
            Sembunyikan dulu
          </button>
        )}
        <ActionDialog
          label="Hapus dari web"
          buttonKind="danger"
          title="Hapus dari web"
          jobId={jobId}
          action={submitDecision}
        >
          <input type="hidden" name="decision" value="remove" />
          <p>
            Lowongannya tidak bisa ditampilkan lagi, dan laporannya selesai.
          </p>
        </ActionDialog>
        <button
          type="submit"
          form="decision"
          name="decision"
          value="dismiss"
          disabled={isPending}
          className={buttonStyle.outline}
        >
          {isHidden ? "Abaikan dan tampilkan lagi" : "Abaikan laporan"}
        </button>
      </div>
    </>
  );
}
