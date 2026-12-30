"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  approveJob,
  decideMissingJob,
  decideReports,
  rejectJob,
  saveCompany,
  saveJob,
  saveJobChoices,
  setJobShown,
} from "@/db/admin";
import { applyVia, roleGroup, workMode } from "@/db/schema";
import { auth, requireAdmin } from "@/lib/auth";
import { convertLogo } from "@/lib/convert-logo";
import {
  cleanLine,
  guessLanguage,
  isOnLinkedIn,
  jobBoardOf,
  parseAmount,
  parseDuration,
  parseWebAddress,
} from "@/lib/job-input";
import type { Rule } from "@/lib/job-rules";
import { logError } from "@/lib/log-error";
import { MAX_LOGO_BYTES } from "@/lib/logo-file";
import { dateInWib } from "@/lib/wib";
import { currencyText } from "./currencies";
import type { FormState } from "./use-admin-form";

const NOT_SAVED: FormState = {
  message: "Belum tersimpan. Coba lagi sebentar lagi.",
};
const PROCESSED: FormState = {
  message: "Lowongan ini sudah diproses. Muat ulang halamannya.",
};

const line = (max: number) =>
  z
    .string()
    .transform(cleanLine)
    .pipe(z.string().max(max, `Paling panjang ${max} huruf.`));
const requiredLine = (max: number, message: string) =>
  line(max).pipe(z.string().min(1, message));
const paragraph = (max: number) =>
  z
    .string()
    .transform((text) =>
      text.replaceAll("\0", "").replaceAll("\r\n", "\n").trim(),
    )
    .pipe(z.string().max(max, `Paling panjang ${max} huruf.`));
const id = z.coerce.number().int().positive().max(2_147_483_647);
const points = z.array(line(500)).max(50, "Paling banyak 50 poin.");
const isTicked = z.literal("on").optional().transform(Boolean);

const asFields = (error: z.ZodError): FormState => ({
  message: "Ada isian yang perlu diperbaiki.",
  fields: Object.fromEntries(
    error.issues
      .toReversed()
      .map((issue) => [String(issue.path[0]), issue.message]),
  ),
});

export async function signOut() {
  await requireAdmin();
  await auth.api.signOut({ headers: await headers() });
  redirect("/masuk");
}

const reportTo =
  (context: z.RefinementCtx) => (path: string, message: string) =>
    context.addIssue({ code: "custom", path: [path], message });

const applyFields = {
  applyVia: z.enum(applyVia.enumValues, "Pilih tempat melamarnya."),
  applyEmail: line(254).default(""),
  applySubject: line(300).default(""),
};
type ApplyInput = z.infer<z.ZodObject<typeof applyFields>>;

function checkEmail(job: ApplyInput, report: ReturnType<typeof reportTo>) {
  if (job.applyVia !== "email") return;
  if (!job.applyEmail) {
    report("applyEmail", "Isi alamat emailnya.");
  } else if (!z.email().safeParse(job.applyEmail).success) {
    report(
      "applyEmail",
      "Alamatnya belum benar. Contohnya hrd@perusahaan.com.",
    );
  }
  if (!job.applySubject) report("applySubject", "Isi subjeknya.");
}

const applyValues = ({ applyVia, applyEmail, applySubject }: ApplyInput) =>
  applyVia === "email"
    ? { applyVia, applyEmail, applySubject }
    : { applyVia, applyEmail: null, applySubject: null };

const jobForm = z
  .object({
    id: id.optional(),
    sourceUrl: requiredLine(2000, "Isi tautan halaman lowongannya.").transform(
      (text, context) => {
        const url = parseWebAddress(text);
        if (url) return url;
        context.addIssue(
          "Alamatnya belum benar. Contohnya perusahaan.com/karier.",
        );
        return z.NEVER;
      },
    ),
    ...applyFields,
    companyName: requiredLine(100, "Isi nama perusahaannya."),
    title: requiredLine(200, "Isi nama posisinya."),
    roleGroups: z.array(z.enum(roleGroup.enumValues)),
    city: line(60).transform((city) => city || null),
    workMode: z.enum(workMode.enumValues, "Pilih mode kerjanya."),
    payMin: z.string().default("").transform(parseAmount),
    payMax: z.string().default("").transform(parseAmount),
    payCurrency: z.string().default("IDR"),
    isPayUnstated: isTicked,
    duration: z.string().transform(parseDuration),
    publishedOn: z.iso.date("Isi tanggal tayangnya."),
    closesAt: z.iso.date().or(z.literal("")).default(""),
    hasNoClosingDate: isTicked,
    skills: z
      .array(line(40).pipe(z.string().min(1)))
      .max(30, "Paling banyak 30 keahlian."),
    tasks: points,
    requirements: points,
    description: paragraph(20_000).optional(),
    isFree: isTicked,
    isApproved: isTicked,
  })
  // Dijalankan juga saat isian lain salah, supaya semua kekurangan tampil sekaligus
  .superRefine(
    (job, context) => {
      const today = dateInWib(new Date());
      const report = reportTo(context);
      checkEmail(job, report);
      const amountHint = "Tulis angkanya saja, misalnya 2.500.000.";
      if (!job.isPayUnstated) {
        if (job.payMin === undefined) report("payMin", amountHint);
        if (job.payMax === undefined) report("payMax", amountHint);
        if (job.payMin === null && job.payMax === null) {
          report("payMin", "Isi bayarannya, atau centang di bawah.");
        }
        if (job.payMin && job.payMax && job.payMax < job.payMin) {
          report("payMax", "Harus lebih besar dari bayaran awalnya.");
        }
        if (!Object.hasOwn(currencyText, job.payCurrency)) {
          report("payCurrency", "Pilih mata uangnya.");
        }
      }
      if (!job.duration) {
        report("duration", "Tulis bulannya, misalnya 6 bulan atau 3–6 bulan.");
      }
      if (job.publishedOn > today) {
        report("publishedOn", "Tanggal tayang tidak boleh setelah hari ini.");
      }
      if (!job.hasNoClosingDate && !job.closesAt) {
        report("closesAt", "Isi tanggalnya, atau centang di bawah.");
      }
      if (!job.hasNoClosingDate && job.closesAt && job.closesAt < today) {
        report("closesAt", "Lowongannya sudah tutup.");
      }
      if (!job.id && !job.isFree) {
        report("isFree", "Centang setelah kamu mengeceknya.");
      }
    },
    { when: () => true },
  )
  .superRefine((job, context) => {
    const report = reportTo(context);
    if (jobBoardOf(job.sourceUrl) && job.applyVia === "company") {
      report(
        "applyVia",
        "Tautannya dari aplikasi loker. Pilih Aplikasi loker atau Email.",
      );
    }
    const hasText =
      Boolean(job.description) ||
      [...job.tasks, ...job.requirements].some(Boolean);
    if (isOnLinkedIn(job.sourceUrl) && hasText) {
      report(
        job.id ? "description" : "tasks",
        "Isi lowongan di LinkedIn tidak boleh disalin. Kosongkan penjelasannya.",
      );
    }
  });

function writeDescription(tasks: string[], requirements: string[]) {
  const language = guessLanguage([...tasks, ...requirements].join(" "));
  const headings = {
    id: ["Yang akan kamu kerjakan", "Syaratnya"],
    en: ["What you’ll do", "Requirements"],
  }[language];
  return [tasks, requirements]
    .map((list) => list.filter(Boolean))
    .map((list, index) =>
      list.length > 0
        ? [headings[index], ...list.map((point) => `- ${point}`)].join("\n")
        : "",
    )
    .filter(Boolean)
    .join("\n\n");
}

const uniqueSkills = (skills: string[]) => [
  ...new Map(skills.map((skill) => [skill.toLowerCase(), skill])).values(),
];

const statusText = {
  pending: "masih menunggu di Antrean",
  published: "sudah disetujui",
  rejected: "sudah ditolak",
  hidden: "sedang disembunyikan",
  removed: "sudah dihapus dari web",
};

export async function submitJob(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = jobForm.safeParse({
    ...Object.fromEntries(form),
    roleGroups: form.getAll("roleGroups"),
    skills: form.getAll("skills"),
    tasks: form.getAll("tasks"),
    requirements: form.getAll("requirements"),
  });
  if (!parsed.success) return asFields(parsed.error);

  const job = parsed.data;
  const description =
    job.description ?? writeDescription(job.tasks, job.requirements);
  const pay = job.isPayUnstated
    ? { payMin: null, payMax: null }
    : { payMin: job.payMin ?? null, payMax: job.payMax ?? job.payMin ?? null };

  let saved: Awaited<ReturnType<typeof saveJob>>;
  try {
    saved = await saveJob(job.id ?? null, {
      sourceUrl: job.sourceUrl,
      ...applyValues(job),
      companyName: job.companyName,
      title: job.title,
      roleGroups: job.roleGroups,
      city: job.city,
      workMode: job.workMode,
      ...job.duration,
      ...pay,
      payCurrency: job.payCurrency,
      publishedOn: job.publishedOn,
      closesAt: job.hasNoClosingDate ? null : job.closesAt,
      skills: uniqueSkills(job.skills),
      description: description || null,
      sourceLanguage: guessLanguage(description),
      isFree: job.isFree,
      isApproved: job.isApproved,
    });
  } catch (error) {
    logError("Lowongan gagal disimpan", error);
    return NOT_SAVED;
  }

  const message = "Ada isian yang perlu diperbaiki.";
  switch (saved.problem) {
    case "processed":
      return PROCESSED;
    case "duplicate":
      return {
        message,
        fields: {
          sourceUrl: `Lowongan dari tautan ini ${statusText[saved.status]}.`,
        },
      };
    case "broken":
      return {
        message: `Tidak bisa disimpan karena melanggar aturan ${ruleText(saved.rule)}`,
      };
    case "unconfirmedFree":
      return {
        message,
        fields: { isFree: "Isinya menyebut biaya. Centang setelah dicek." },
      };
    case "unconfirmedPaid":
      return {
        message,
        fields: {
          sourceUrl:
            "Lowongan yang sudah disetujui tidak bisa dipindah ke tautan LinkedIn lain. Tambahkan sebagai lowongan baru.",
        },
      };
  }
  redirect(`/admin${job.isApproved ? "/tampil" : ""}?lowongan=${saved.jobId}`);
}

const ruleText = ({ code, name, text }: Rule) => `${code}, ${name}. ${text}`;

const choicesForm = z.object({
  id,
  roleGroups: z.array(z.enum(roleGroup.enumValues)),
  ...applyFields,
  workMode: z.enum(workMode.enumValues).optional(),
  isFree: isTicked,
  isPaid: isTicked,
});
const approvalForm = choicesForm.superRefine((job, context) =>
  checkEmail(job, reportTo(context)),
);

const readChoices = (form: FormData) => ({
  ...Object.fromEntries(form),
  roleGroups: form.getAll("roleGroups"),
});

export async function submitChoices(form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = choicesForm.safeParse(readChoices(form));
  if (!parsed.success) return NOT_SAVED;
  const { id, roleGroups, workMode } = parsed.data;
  // Alamat yang belum selesai diketik tidak menghalangi pilihan lain tersimpan
  const isComplete = approvalForm.safeParse(readChoices(form)).success;
  try {
    const isSaved = await saveJobChoices(id, {
      roleGroups,
      workMode,
      ...(isComplete && applyValues(parsed.data)),
    });
    if (!isSaved) return PROCESSED;
  } catch (error) {
    logError("Pilihan lowongan gagal disimpan", error);
    return NOT_SAVED;
  }
  refresh();
  return null;
}

export async function submitApproval(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = approvalForm.safeParse(readChoices(form));
  if (!parsed.success) return asFields(parsed.error);
  const { id, isFree, isPaid, roleGroups, workMode } = parsed.data;
  const choices = { roleGroups, workMode, ...applyValues(parsed.data) };

  let refused: Awaited<ReturnType<typeof approveJob>>;
  try {
    refused = await approveJob(id, choices, { free: isFree, paid: isPaid });
  } catch (error) {
    logError("Lowongan gagal disetujui", error);
    return NOT_SAVED;
  }

  switch (refused?.problem) {
    case "processed":
      return PROCESSED;
    case "broken":
      return {
        message: `Tidak bisa disetujui karena melanggar aturan ${ruleText(refused.rule)}`,
      };
    case "unconfirmedFree":
      return {
        message:
          "Cek dulu soal biayanya, lalu centang bahwa peserta tidak membayar apa pun.",
      };
    case "unconfirmedPaid":
      return {
        message:
          "Buka dulu halamannya di LinkedIn, lalu centang bahwa magangnya dibayar.",
      };
  }
  redirect("/admin");
}

const rejection = z.object({
  id,
  reason: requiredLine(500, "Tulis alasannya dulu."),
  isSiteSuspicious: isTicked,
});

export async function submitRejection(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = rejection.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  try {
    const { id, reason, isSiteSuspicious } = parsed.data;
    if (!(await rejectJob(id, reason, isSiteSuspicious))) {
      return PROCESSED;
    }
  } catch (error) {
    logError("Lowongan gagal ditolak", error);
    return NOT_SAVED;
  }
  redirect("/admin");
}

const missingDecision = z.object({ id, decision: z.enum(["open", "closed"]) });

export async function submitMissingDecision(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = missingDecision.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NOT_SAVED;
  try {
    const { id, decision } = parsed.data;
    if (!(await decideMissingJob(id, decision === "open"))) return PROCESSED;
  } catch (error) {
    logError("Lowongan yang hilang gagal diproses", error);
    return NOT_SAVED;
  }
  redirect("/admin");
}

const visibility = z.object({ id, decision: z.enum(["show", "hide"]) });

export async function submitVisibility(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = visibility.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NOT_SAVED;
  const { id, decision } = parsed.data;
  try {
    if (!(await setJobShown(id, decision === "show"))) return PROCESSED;
  } catch (error) {
    logError("Lowongan gagal ditarik atau ditampilkan lagi", error);
    return NOT_SAVED;
  }
  redirect(`/admin/tampil?lowongan=${id}`);
}

const decision = z.object({
  id,
  decision: z.enum(["hide", "remove", "dismiss"]),
  lastSeenReportId: id.optional(),
});

export async function submitDecision(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = decision.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NOT_SAVED;
  try {
    const { id, decision, lastSeenReportId } = parsed.data;
    if (!(await decideReports(id, decision, lastSeenReportId))) {
      return PROCESSED;
    }
  } catch (error) {
    logError("Laporan gagal diproses", error);
    return NOT_SAVED;
  }
  redirect(
    parsed.data.decision === "hide"
      ? `/admin/laporan?lowongan=${parsed.data.id}`
      : "/admin/laporan",
  );
}

const optionalAddress = line(2000).transform((text, context) => {
  if (!text) return null;
  const url = parseWebAddress(text);
  if (url) return url;
  context.addIssue("Alamatnya belum benar. Contohnya perusahaan.com.");
  return z.NEVER;
});

const companyForm = z.object({
  id: id.optional(),
  jobId: id.optional(),
  name: requiredLine(100, "Isi nama perusahaannya."),
  description: paragraph(600).transform((text) => text || null),
  websiteUrl: optionalAddress,
  careersUrl: optionalAddress,
  isChecked: isTicked,
  logo: z.instanceof(File).transform(async (file, context) => {
    if (file.size === 0) return null;
    const logo =
      file.size <= MAX_LOGO_BYTES &&
      (await convertLogo(Buffer.from(await file.arrayBuffer())));
    if (logo) return logo;
    context.addIssue(
      "Pakai gambar PNG, JPG, WebP, atau SVG yang terlihat di latar putih, minimal 64 px dan paling besar 500 KB.",
    );
    return z.NEVER;
  }),
});

export async function submitCompany(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const parsed = await companyForm.safeParseAsync(Object.fromEntries(form));
  if (!parsed.success) return asFields(parsed.error);

  const { id, jobId, ...company } = parsed.data;
  try {
    if ((await saveCompany(id ?? null, company)) === "duplicate") {
      return {
        message: "Ada isian yang perlu diperbaiki.",
        fields: { name: "Perusahaan dengan nama ini sudah ada." },
      };
    }
  } catch (error) {
    logError("Perusahaan gagal disimpan", error);
    return NOT_SAVED;
  }
  redirect(jobId ? `/admin?lowongan=${jobId}` : "/admin/perusahaan");
}
