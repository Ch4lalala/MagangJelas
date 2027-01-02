"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { JobCard } from "@/components/job-card";
import type { listJobSuggestions } from "@/db/admin";
import type { ListedJob } from "@/db/jobs";
import type { jobs } from "@/db/schema";
import { cleanLine, parseAmount, parseDuration } from "@/lib/job-input";
import { durationText, workModeText } from "@/lib/job-text";
import { dateInWib } from "@/lib/wib";
import { submitJob } from "./actions";
import { ApplicantPicker } from "./applicant-picker";
import { ApplyFields } from "./apply-fields";
import { currencyText } from "./currencies";
import {
  buttonStyle,
  Checkbox,
  Choices,
  FieldError,
  SelectField,
  TextArea,
  TextField,
} from "./fields";
import { PointsInput } from "./points-input";
import { RoleGroupPicker } from "./role-group-picker";
import { SkillsInput } from "./skills-input";
import { useAdminForm } from "./use-admin-form";

type SavedJob = typeof jobs.$inferSelect & { companyName: string };
type Suggestions = Awaited<ReturnType<typeof listJobSuggestions>>;

const card =
  "flex flex-col gap-4 rounded-card border border-line bg-panel p-4 sm:p-6";
const fieldRow = "flex flex-col gap-4 sm:flex-row sm:gap-3";
const periodText = { hour: "per jam", month: "per bulan", total: "total" };

const amountText = (amount?: number | null) =>
  amount?.toLocaleString("id") ?? "";

function readCard(
  form: FormData,
  suggestions: Suggestions,
  payPeriod: ListedJob["payPeriod"],
  now: Date,
): Omit<ListedJob, "skills"> {
  const text = (name: string) => cleanLine(String(form.get(name) ?? ""));
  const companyName = text("companyName") || "Nama perusahaan";
  const payMin = parseAmount(text("payMin")) ?? null;
  const publishedOn = text("publishedOn");

  return {
    id: 0,
    slug: "",
    title: text("title") || "Nama posisi",
    roleGroups: [],
    companyName,
    companyLogoPath:
      suggestions.companies.find(
        ({ name }) => name.toLowerCase() === companyName.toLowerCase(),
      )?.logoPath ?? null,
    city: text("city") || null,
    workMode: (text("workMode") || "unknown") as ListedJob["workMode"],
    ...(parseDuration(text("duration")) ?? {
      durationMinMonths: null,
      durationMaxMonths: null,
    }),
    payMin,
    payMax: parseAmount(text("payMax")) ?? payMin,
    payCurrency: text("payCurrency") || "IDR",
    payPeriod,
    closesAt: text("closesAt") || null,
    postedAt:
      publishedOn && publishedOn < dateInWib(now) ? new Date(publishedOn) : now,
  };
}

export function JobForm({
  job,
  suggestions,
  now,
}: {
  job?: SavedJob;
  suggestions: Suggestions;
  now: Date;
}) {
  const { state, isPending, formProps } = useAdminForm(submitJob);
  const errors = state?.fields ?? {};
  const form = useRef<HTMLFormElement>(null);
  const today = dateInWib(now);
  const payPeriod = job?.payPeriod ?? "month";
  const hasPay = Boolean(job?.payMin ?? job?.payMax);
  const isApproved = job !== undefined && job.status !== "pending";
  const shownDate = job?.postedAt ?? job?.publishedAt;

  const [skills, setSkills] = useState(job?.skills ?? []);
  const [isPayUnstated, setIsPayUnstated] = useState(
    job !== undefined && !hasPay,
  );
  const [hasNoClosingDate, setHasNoClosingDate] = useState(
    job !== undefined && job.closesAt === null,
  );
  const [applyVia, setApplyVia] = useState<string>(job?.applyVia ?? "company");
  const [shown, setShown] = useState(() =>
    readCard(new FormData(), suggestions, payPeriod, now),
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: sakelarnya mematikan kolom, jadi isinya perlu dibaca lagi
  useEffect(() => {
    if (!form.current) return;
    setShown(readCard(new FormData(form.current), suggestions, payPeriod, now));
  }, [isPayUnstated, hasNoClosingDate]);

  useEffect(() => {
    if (!state?.fields) return;
    form.current
      ?.querySelector<HTMLElement>("[aria-invalid], [data-invalid] input")
      ?.focus();
  }, [state]);

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <form
        ref={form}
        {...formProps}
        onChange={(event) =>
          setShown(
            readCard(
              new FormData(event.currentTarget),
              suggestions,
              payPeriod,
              now,
            ),
          )
        }
        className="flex min-w-0 flex-1 flex-col gap-6"
      >
        {job && <input type="hidden" name="id" value={job.id} />}
        {isApproved && <input type="hidden" name="isApproved" value="on" />}
        <section className={card}>
          <h2 className="text-subtitle">Sumber</h2>
          <TextField
            label="Tautan halaman lowongan"
            name="sourceUrl"
            inputMode="url"
            maxLength={2000}
            placeholder="Contoh: perusahaan.com/karier/backend-intern"
            defaultValue={job?.sourceUrl}
            error={errors.sourceUrl}
          />
          <div className="flex flex-col gap-1.5">
            <p aria-hidden className="font-bold text-small">
              Lamar lewat
            </p>
            <Choices
              legend="Lamar lewat"
              name="applyVia"
              options={{
                company: "Web perusahaan",
                job_board: "Aplikasi loker",
                form: "Formulir",
                email: "Email",
              }}
              defaultValue={job?.applyVia ?? "company"}
              error={errors.applyVia}
              onChange={(event) => setApplyVia(event.target.value)}
            />
          </div>
          <ApplyFields
            via={applyVia}
            title={shown.title}
            job={job}
            errors={errors}
          />
        </section>

        <section className={card}>
          <h2 className="text-subtitle">Lowongan</h2>
          <div className={fieldRow}>
            <TextField
              label="Perusahaan"
              name="companyName"
              list="companies"
              maxLength={100}
              defaultValue={job?.companyName}
              error={errors.companyName}
            />
            <datalist id="companies">
              {suggestions.companies.map(({ name }) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <TextField
              label="Posisi"
              name="title"
              maxLength={200}
              defaultValue={job?.title}
              error={errors.title}
            />
          </div>
          <div className={fieldRow}>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p aria-hidden className="font-bold text-small">
                Kelompok posisi
              </p>
              <RoleGroupPicker defaultValue={job?.roleGroups ?? []} />
            </div>
            <TextField
              label="Kota"
              name="city"
              list="cities"
              maxLength={60}
              placeholder="Kosongkan kalau tidak ditulis"
              defaultValue={job?.city ?? ""}
              error={errors.city}
            />
            <datalist id="cities">
              {suggestions.cities.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </div>
          <div className="flex flex-col gap-1.5">
            <p aria-hidden className="font-bold text-small">
              Mode kerja
            </p>
            <Choices
              legend="Mode kerja"
              name="workMode"
              options={{ ...workModeText, unknown: "Belum ditulis" }}
              defaultValue={job?.workMode}
              error={errors.workMode}
            />
          </div>
          <div className="flex flex-col">
            <p aria-hidden className="font-bold text-small">
              Terbuka untuk
            </p>
            <ApplicantPicker defaultValue={job?.applicants ?? []} />
            <p className="text-ink-muted text-small">
              Kosongkan kalau tidak ditulis.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <div className={fieldRow}>
              <TextField
                label={`Bayaran ${periodText[payPeriod]}, dari`}
                name="payMin"
                inputMode="numeric"
                placeholder="Contoh: 2.500.000"
                disabled={isPayUnstated}
                defaultValue={amountText(job?.payMin)}
                error={errors.payMin}
              />
              <TextField
                label="Sampai (boleh kosong)"
                name="payMax"
                inputMode="numeric"
                placeholder="Contoh: 3.000.000"
                disabled={isPayUnstated}
                defaultValue={
                  job?.payMax === job?.payMin ? "" : amountText(job?.payMax)
                }
                error={errors.payMax}
              />
              <SelectField
                label="Mata uang"
                name="payCurrency"
                disabled={isPayUnstated}
                defaultValue={job?.payCurrency ?? "IDR"}
                error={errors.payCurrency}
              >
                {Object.entries(currencyText).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
            </div>
            <Checkbox
              label="Dibayar, tapi angkanya tidak ditulis"
              name="isPayUnstated"
              checked={isPayUnstated}
              onChange={(event) => setIsPayUnstated(event.target.checked)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <div className={fieldRow}>
              <TextField
                label="Lama magang"
                name="duration"
                maxLength={20}
                placeholder="Contoh: 3–6 bulan"
                defaultValue={job ? (durationText(job) ?? "") : ""}
                error={errors.duration}
              />
              <TextField
                label="Tanggal tayang"
                name="publishedOn"
                type="date"
                max={today}
                defaultValue={shownDate ? dateInWib(shownDate) : today}
                error={errors.publishedOn}
              />
              <TextField
                label="Tanggal tutup"
                name="closesAt"
                type="date"
                min={today}
                disabled={hasNoClosingDate}
                defaultValue={job?.closesAt ?? ""}
                error={errors.closesAt}
              />
            </div>
            <Checkbox
              label="Tidak ada tanggal tutup"
              name="hasNoClosingDate"
              checked={hasNoClosingDate}
              onChange={(event) => setHasNoClosingDate(event.target.checked)}
            />
          </div>
        </section>

        <section className={card}>
          <h2 className="text-subtitle">Isi</h2>
          <SkillsInput
            skills={skills}
            suggestions={suggestions.skills}
            error={errors.skills}
            onChange={setSkills}
          />
          {job ? (
            <div id="description" className="scroll-mt-6">
              <TextArea
                label={
                  job.descriptionOriginal
                    ? "Penjelasan dalam bahasa Indonesia"
                    : "Penjelasan"
                }
                name="description"
                maxLength={20_000}
                defaultValue={job.description ?? ""}
                error={errors.description}
              />
              <p className="mt-1.5 text-ink-muted text-small">
                Tulis judul bagian di barisnya sendiri. Setiap poin diawali
                tanda “- ”, dan antarbagian dipisah satu baris kosong.
              </p>
            </div>
          ) : (
            <>
              <PointsInput
                label="Yang akan dikerjakan"
                name="tasks"
                error={errors.tasks}
              />
              <PointsInput
                label="Syarat"
                name="requirements"
                error={errors.requirements}
              />
              <p className="text-ink-muted text-small">
                Tulis dalam bahasa aslinya.
              </p>
            </>
          )}
        </section>

        {(!job || isApproved) && (
          <div data-invalid={errors.isFree ? true : undefined}>
            <Checkbox
              name="isFree"
              label="Sudah saya cek: peserta tidak membayar apa pun"
            />
            <FieldError>{errors.isFree}</FieldError>
          </div>
        )}
        <div role="alert" className="empty:hidden">
          <FieldError>{state?.message}</FieldError>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={isPending}
            className={buttonStyle.main}
          >
            {job ? "Simpan perubahan" : "Simpan ke Antrean"}
          </button>
          <Link
            href={
              job
                ? `/admin${isApproved ? "/tampil" : ""}?lowongan=${job.id}`
                : "/admin"
            }
            className={buttonStyle.outline}
          >
            Batal
          </Link>
        </div>
      </form>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-8 lg:w-[360px] lg:shrink-0">
        <h2 className="font-bold">Kartunya nanti begini</h2>
        <div inert>
          <JobCard job={{ ...shown, skills }} now={now} />
        </div>
        <p className="text-ink-muted text-small">
          Berubah langsung mengikuti isian di formulir.
        </p>
      </aside>
    </div>
  );
}
