"use client";

import { useActionState, useState } from "react";
import { openDialog } from "@/components/open-dialog";
import { SidePanel } from "@/components/side-panel";
import type { reportReason } from "@/db/schema";
import { reportReasonText } from "@/lib/job-text";
import { type ReportStatus, sendReport } from "./actions";

type ReportState = Awaited<ReturnType<typeof sendReport>> | null;

async function sendFromBrowser(previous: ReportState, form: FormData) {
  try {
    return await sendReport(previous, form);
  } catch {
    return {
      status: "failed",
      reason: form.get("reason"),
      note: form.get("note"),
    } as const;
  }
}

// Server merender aksi aslinya, supaya formulirnya jalan sebelum atau tanpa
// JavaScript. Di browser, kiriman yang gagal karena internet putus ditangkap.
const action = typeof window === "undefined" ? sendReport : sendFromBrowser;

const statusText: Record<ReportStatus, string> = {
  sent: "Laporanmu sudah kami terima. Lowongannya tetap tampil sampai selesai kami periksa.",
  invalid: "Laporannya belum terkirim. Pilih satu alasan, lalu kirim lagi.",
  limited: "Terlalu banyak laporan dari jaringanmu. Coba lagi satu jam lagi.",
  failed:
    "Laporannya belum terkirim. Periksa internetmu atau coba lagi sebentar lagi.",
  closed: "Lowongan ini sudah tidak dibuka, jadi tidak perlu dilaporkan lagi.",
};

const PANEL_ID = "report-panel";

export function Report({
  slug,
  jobName,
  reasons,
  maxNoteLength,
}: {
  slug: string;
  jobName: string;
  reasons: typeof reportReason.enumValues;
  maxNoteLength: number;
}) {
  const [state, formAction, isSending] = useActionState<ReportState, FormData>(
    action,
    null,
  );
  const isSent = state?.status === "sent";
  // Hanya terisi kalau halamannya dirender ulang oleh kiriman tanpa JavaScript.
  // Panel yang ditutup saat mengirim tidak boleh terbuka lagi oleh jawabannya.
  const [startsOpen] = useState(state !== null);

  return (
    <>
      <button
        type="button"
        {...openDialog(PANEL_ID)}
        className="-my-3 cursor-pointer py-3 font-bold underline"
      >
        Laporkan lowongan ini
      </button>
      <SidePanel
        id={PANEL_ID}
        open={startsOpen}
        title={isSent ? "Terima kasih" : "Ada yang salah dengan lowongan ini?"}
        text={jobName}
      >
        <p
          role="status"
          className={`empty:hidden ${isSent ? "" : "font-bold text-danger"}`}
        >
          {state && !isSending && statusText[state.status]}
        </p>
        {isSent ? (
          <form method="dialog">
            <button
              type="submit"
              // biome-ignore lint/a11y/noAutofocus: tombol kirim yang tadi difokus sudah hilang
              autoFocus
              className="h-12 w-full cursor-pointer rounded-control bg-ink font-bold text-panel"
            >
              Tutup
            </button>
          </form>
        ) : (
          <form action={formAction} className="flex flex-col gap-6">
            <input type="hidden" name="slug" value={slug} />
            <fieldset>
              <legend className="sr-only">Alasan</legend>
              {reasons.map((reason) => (
                <label
                  key={reason}
                  className="flex cursor-pointer items-center gap-3 border-line border-b py-3.5 has-checked:font-bold"
                >
                  <input
                    type="radio"
                    name="reason"
                    value={reason}
                    required
                    defaultChecked={state?.reason === reason}
                    className="size-[22px] shrink-0 appearance-none rounded-full border-[1.5px] border-field checked:border-[7px] checked:border-ink"
                  />
                  {reportReasonText[reason]}
                </label>
              ))}
            </fieldset>
            <label className="font-bold text-small">
              Ceritakan sedikit (boleh kosong)
              <input
                name="note"
                defaultValue={state?.note?.toString()}
                maxLength={maxNoteLength}
                placeholder="Contoh: diminta transfer deposit"
                autoComplete="off"
                className="mt-1.5 h-[50px] w-full rounded-control border-[1.5px] border-field px-3.5 font-normal text-body placeholder:text-ink-muted placeholder:opacity-100"
              />
            </label>
            <button
              type="submit"
              disabled={isSending}
              className="h-12 cursor-pointer rounded-control bg-ink font-bold text-panel disabled:cursor-default"
            >
              {isSending ? "Mengirim…" : "Kirim laporan"}
            </button>
            <p className="text-ink-muted text-small">
              Setiap laporan kami periksa sendiri. Kalau terbukti, lowongannya
              kami hapus.
            </p>
          </form>
        )}
      </SidePanel>
    </>
  );
}
