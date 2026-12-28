import type { jobs } from "@/db/schema";
import { isOnLinkedIn } from "./job-input";
import { dateText, payText, roleGroupText, workModeText } from "./job-text";
import { dateInWib } from "./wib";

type Job = Pick<
  typeof jobs.$inferSelect,
  | "title"
  | "description"
  | "descriptionOriginal"
  | "roleGroups"
  | "skills"
  | "payMin"
  | "payMax"
  | "payCurrency"
  | "payPeriod"
  | "workMode"
  | "closesAt"
  | "sourceName"
  | "sourceUrl"
  | "applyVia"
>;

export type Rule = {
  code: string;
  name: string;
  text: string;
  status: "passed" | "check" | "broken";
};

const feeWords =
  /(?<!\p{L})(biaya|deposit|fees?|pendaftaran berbayar|uang (?:jaminan|muka|pangkal|pendaftaran))(?!\p{L})/iu;
const unpaidWords =
  /(?<!\p{L})((?:un|non|not)[ -]*paid|tidak (?:di ?bayar|di ?gaji|berbayar)|(?:tanpa|tidak ada) (?:bayaran|gaji))(?!\p{L})/iu;

// Teks yang disalin dari web sering membawa strip khusus dan karakter tak terlihat
const plainText = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\p{Pd}\u2212]/gu, "-")
    .replace(/\s+/g, " ");

function findWords(job: Job, words: RegExp) {
  const text = plainText(
    [job.title, job.description, job.descriptionOriginal]
      .filter(Boolean)
      .join("\n"),
  );
  const found = words.exec(text);
  if (!found) return null;
  const line = text
    .slice(Math.max(0, found.index - 40), found.index + found[0].length + 40)
    .trim();
  return `Ada kata “${found[0]}” di “${line}”.`;
}

export const mentionsFee = (job: Job) => findWords(job, feeWords) !== null;

export function checkRules(job: Job, now: Date): Rule[] {
  const fee = findWords(job, feeWords);
  const unpaid = findWords(job, unpaidWords);
  const pay = payText(job, "long");
  const field = [
    ...job.roleGroups.map((group) => roleGroupText[group]),
    ...job.skills,
  ].join(", ");
  const isClosed = job.closesAt !== null && job.closesAt < dateInWib(now);

  return [
    {
      code: "A1",
      name: "Tidak memungut biaya",
      text: fee ?? "Tidak ada kata biaya, deposit, atau pendaftaran berbayar.",
      status: fee ? "check" : "passed",
    },
    {
      code: "A2",
      name: "Bidang IT",
      text:
        job.roleGroups.length > 0
          ? `${field}.`
          : "Belum ada kelompok posisinya. Pastikan bidangnya IT.",
      status: job.roleGroups.length > 0 ? "passed" : "check",
    },
    {
      code: "A3",
      name: "Dibayar",
      text: pay
        ? `Tertulis ${pay}.`
        : "Angkanya tidak ditulis, jadi tampil sebagai Paid.",
      status: pay ? "passed" : "check",
    },
    {
      code: "A4",
      name: "Bukan unpaid",
      text: unpaid ?? "Kata unpaid tidak ditemukan.",
      status: unpaid ? "broken" : "passed",
    },
    {
      code: "A5",
      name: "Mode kerja",
      text:
        job.workMode === "unknown"
          ? "Mode kerjanya belum ditulis."
          : `${workModeText[job.workMode]}.`,
      status: job.workMode === "unknown" ? "check" : "passed",
    },
    ...(job.workMode === "wfh_global"
      ? [
          {
            code: "A6",
            name: "WFH luar negeri",
            text: "Pastikan pelamar dari Indonesia diterima.",
            status: "check" as const,
          },
        ]
      : []),
    {
      code: "A7",
      name: "Belum tutup",
      text: job.closesAt
        ? `${isClosed ? "Sudah tutup" : "Tutup"} ${dateText(job.closesAt, "numeric")}.`
        : "Tanggal tutup tidak ditulis. Hilang otomatis setelah 30 hari.",
      status: isClosed ? "broken" : "passed",
    },
    {
      code: "A9",
      name: "Sumber tercatat",
      text: isOnLinkedIn(job.sourceUrl)
        ? "Hanya ada di LinkedIn."
        : job.applyVia === "company"
          ? `Situs resmi ${job.sourceName}.`
          : `${job.sourceName}.`,
      status: isOnLinkedIn(job.sourceUrl) ? "check" : "passed",
    },
  ];
}
