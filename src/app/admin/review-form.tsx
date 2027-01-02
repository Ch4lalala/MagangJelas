"use client";

import Link from "next/link";
import { type ReactNode, startTransition, useState } from "react";
import type { jobs } from "@/db/schema";
import { isOnLinkedIn, jobBoardOf } from "@/lib/job-input";
import { workModeText } from "@/lib/job-text";
import { ActionDialog } from "./action-dialog";
import { submitApproval, submitChoices, submitRejection } from "./actions";
import { ApplicantPicker } from "./applicant-picker";
import { ApplyFields } from "./apply-fields";
import { buttonStyle, Checkbox, Choices, FieldError, TextArea } from "./fields";
import { RoleGroupPicker } from "./role-group-picker";
import { type FormState, useAdminForm } from "./use-admin-form";

const row =
  "flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 font-bold [&>:not(:first-child)]:font-normal";

// Tulisan disimpan setelah selesai diketik, bukan di setiap huruf
const isTyped = (target: EventTarget) =>
  target instanceof HTMLInputElement && target.type === "text";

export function ReviewForm({
  job,
  needsFeeCheck,
  isNewCompany,
  children,
}: {
  job: Pick<
    typeof jobs.$inferSelect,
    | "id"
    | "title"
    | "workMode"
    | "roleGroups"
    | "applicants"
    | "skills"
    | "applyVia"
    | "applyUrl"
    | "applyEmail"
    | "applySubject"
    | "sourceUrl"
  >;
  needsFeeCheck: boolean;
  isNewCompany: boolean;
  children: ReactNode;
}) {
  const { state, isPending, formProps } = useAdminForm(submitApproval);
  const [saveState, setSaveState] = useState<FormState>(null);
  const [asksWorkMode] = useState(job.workMode === "unknown");
  const needsPaidCheck = isOnLinkedIn(job.sourceUrl);
  const [isPaid, setIsPaid] = useState(false);
  const [applyVia, setApplyVia] = useState<string>(job.applyVia);
  const editPage = `/admin/lowongan/${job.id}`;

  const save = (form: FormData) =>
    startTransition(async () => {
      try {
        setSaveState(await submitChoices(form));
      } catch {
        setSaveState({
          message: "Pilihannya belum tersimpan. Periksa internetmu.",
        });
      }
    });

  return (
    <>
      <form
        id="review"
        {...formProps}
        onChange={(event) => {
          if (!isTyped(event.target)) save(new FormData(event.currentTarget));
        }}
        onBlur={(event) => {
          if (isTyped(event.target)) save(new FormData(event.currentTarget));
        }}
        onKeyDown={(event) => {
          // Bawaan browser, Enter di kolom isian menekan tombol Setujui
          if (event.key !== "Enter") return;
          if (!(event.target instanceof HTMLInputElement)) return;
          event.preventDefault();
          save(new FormData(event.currentTarget));
        }}
        className="flex flex-col gap-5"
      >
        <input type="hidden" name="id" value={job.id} />
        {asksWorkMode && (
          <div className={row}>
            <p>Pilih mode kerjanya</p>
            <Choices
              legend="Mode kerja"
              name="workMode"
              options={{ ...workModeText, unknown: "Belum ditulis" }}
              isSeparate
            />
          </div>
        )}
        <div className={row}>
          <p>Kelompok posisi</p>
          <RoleGroupPicker defaultValue={job.roleGroups} />
        </div>
        <div className={row}>
          <p>Terbuka untuk</p>
          <ApplicantPicker defaultValue={job.applicants} />
        </div>
        <div className={row}>
          <p>Keahlian yang dibutuhkan</p>
          <div className="flex flex-wrap items-center gap-2.5 text-small">
            {job.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-pill border border-stone bg-panel px-3 py-1 text-ink-muted"
              >
                {skill}
              </span>
            ))}
            <Link
              href={`${editPage}#skills`}
              className="-my-3 py-3 font-bold underline"
            >
              Tambah<span className="sr-only"> keahlian</span>
            </Link>
          </div>
        </div>
        <div className={row}>
          <p>Lamar lewat</p>
          <Choices
            legend="Lamar lewat"
            name="applyVia"
            options={
              jobBoardOf(job.sourceUrl)
                ? {
                    job_board: "Aplikasi loker",
                    form: "Formulir",
                    email: "Email",
                  }
                : {
                    company: "Web perusahaan",
                    job_board: "Aplikasi loker",
                    form: "Formulir",
                    email: "Email",
                  }
            }
            defaultValue={job.applyVia}
            onChange={(event) => setApplyVia(event.target.value)}
          />
        </div>
        <ApplyFields
          via={applyVia}
          title={job.title}
          job={job}
          errors={state?.fields}
        />
        {children}
        {needsFeeCheck && (
          <Checkbox
            name="isFree"
            label="Sudah saya cek: peserta tidak membayar apa pun"
          />
        )}
        {needsPaidCheck && (
          <Checkbox
            name="isPaid"
            checked={isPaid}
            onChange={(event) => setIsPaid(event.target.checked)}
            label="Saya sudah membuka halamannya, dan magangnya benar-benar dibayar"
          />
        )}
        <div role="alert" className="empty:hidden">
          <FieldError>{state?.message ?? saveState?.message}</FieldError>
        </div>
      </form>
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          form="review"
          disabled={isPending || (needsPaidCheck && !isPaid)}
          className={buttonStyle.main}
        >
          Setujui dan tampilkan
        </button>
        <Link href={editPage} className={buttonStyle.outline}>
          Ubah isi
        </Link>
        <ActionDialog
          label="Tolak dengan alasan"
          buttonKind="outline"
          title="Tolak lowongan"
          jobId={job.id}
          action={submitRejection}
        >
          <TextArea
            label="Alasan"
            name="reason"
            maxLength={500}
            placeholder="Contoh: judulnya menyebut unpaid"
          />
          {isNewCompany && (
            <Checkbox
              name="isSiteSuspicious"
              label="Perusahaannya mencurigakan. Tolak semua lowongannya dan jangan buka situsnya lagi"
            />
          )}
        </ActionDialog>
      </div>
    </>
  );
}
