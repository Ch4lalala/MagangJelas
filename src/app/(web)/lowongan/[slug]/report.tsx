"use client";

import { IconX } from "@tabler/icons-react";
import { type MouseEvent, useActionState, useState } from "react";
import type { reportReason } from "@/db/schema";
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

const reasonText: Record<(typeof reportReason.enumValues)[number], string> = {
  asks_money: "Meminta uang dari pelamar",
  suspicious: "Mencurigakan atau penipuan",
  wrong_info: "Infonya salah atau tidak sesuai",
  closed: "Sudah tutup",
  other: "Alasan lain",
};

const statusText: Record<ReportStatus, string> = {
  sent: "Laporanmu sudah kami terima. Lowongannya tetap tampil sampai selesai kami periksa.",
  invalid: "Laporannya belum terkirim. Pilih satu alasan, lalu kirim lagi.",
  limited: "Terlalu banyak laporan dari jaringanmu. Coba lagi satu jam lagi.",
  failed:
    "Laporannya belum terkirim. Periksa internetmu atau coba lagi sebentar lagi.",
  closed: "Lowongan ini sudah tidak dibuka, jadi tidak perlu dilaporkan lagi.",
};

const PANEL_ID = "report-panel";
const openPanel = { command: "show-modal", commandfor: PANEL_ID };

function openInOlderBrowser({ currentTarget }: MouseEvent) {
  if ("command" in currentTarget) return;
  (document.getElementById(PANEL_ID) as HTMLDialogElement).showModal();
}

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
        {...openPanel}
        onClick={openInOlderBrowser}
        className="-my-3 cursor-pointer py-3 font-bold underline"
      >
        Laporkan lowongan ini
      </button>
      <dialog
        id={PANEL_ID}
        open={startsOpen}
        // Panel bisa sudah dibuka tombolnya sebelum JavaScript selesai dimuat
        suppressHydrationWarning
        closedby="any"
        aria-labelledby="report-title"
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[480px] flex-col gap-6 overflow-y-auto wrap-anywhere bg-panel px-5 py-7 text-ink backdrop:bg-ink/40 open:flex sm:px-8"
      >
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 id="report-title" className="text-title">
              {isSent ? "Terima kasih" : "Ada yang salah dengan lowongan ini?"}
            </h2>
            <p className="mt-1.5 text-ink-muted">{jobName}</p>
          </div>
          <form method="dialog">
            <button
              type="submit"
              aria-label="Tutup"
              className="-mt-0.5 -mr-0.5 flex size-11 cursor-pointer items-center justify-center rounded-control"
            >
              <IconX size={24} aria-hidden />
            </button>
          </form>
        </div>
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
                  {reasonText[reason]}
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
      </dialog>
    </>
  );
}
