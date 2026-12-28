import type { jobs } from "@/db/schema";
import { isOnLinkedIn } from "./job-input.ts";
import { dateText, payText, roleGroupText, workModeText } from "./job-text.ts";
import { dateInWib, daysBetween } from "./wib.ts";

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
> &
  Partial<
    Pick<
      typeof jobs.$inferSelect,
      "evidence" | "foundVia" | "needsOfficialSearch" | "publishedAt"
    >
  >;

export type Rule = {
  code: string;
  name: string;
  text: string;
  status: "passed" | "check" | "broken";
};

const OLD_AFTER_DAYS = 90;

const feeWords =
  /(?<!\p{L})(biaya|deposit|(?<!(?:internship|intern|paid|monthly) )fees?|pendaftaran berbayar|uang (?:jaminan|muka|pangkal|pendaftaran))(?!\p{L})/iu;

// “Internship fee” bisa uang untuk peserta, bisa juga uang dari peserta. Kalau kalimatnya tidak jelas, admin yang memastikan
const internFee =
  "(?:(?:paid|monthly|competitive|attractive) )*(?:internship|intern|paid|monthly) fees?(?!\\p{L})";
const internFeeWords = new RegExp(`(?<!\\p{L})${internFee}`, "iu");
const endsWithInternFee = new RegExp(
  `(?<!\\p{L})${internFee}[^\\p{L}\\d]*$`,
  "iu",
);
const amountWords =
  /(?:rp|idr|usd|sgd|\$)\.? ?\d|\d ?(?:juta|jt|ribu|rb|k|million|usd|idr|rupiah)(?!\p{L})|\d[.,]\d{3}/iu;
const chargeWords =
  /(?<!\p{L})(payable|due|(?:non-?)?refund\p{L}*|cover(?:s|ing)?|charg\p{L}*|collect\p{L}*|from (?:the |each |all )?(?:interns?|participants?|students?)|proof of|bukti|must be paid|paid (?:before|upfront|up front|in advance)|by (?:the |each |all )?(?:interns?|participants?|students?|applicants?|candidates?)|before|sebelum|(?<!(?:we|we will|company|company will|kami|kami akan|perusahaan|perusahaan akan) )(?:pay|bayar|membayar)|dibayar(?:kan)? (?:oleh|peserta|mahasiswa|saat|di (?:muka|awal))|(?:di|me)nanggung|ditanggung(?! (?:oleh )?(?:perusahaan|kami))|(?:di|me)lunasi|pelunasan|lunas|dikenakan|dikenai|ditarik|menarik|per (?:peserta|participant)|dibebankan|dipungut|disetor\p{L}*|menyetor|transfer (?:ke|to)|rekening kami|our account|(?:ke|kepada) kami|to us|(?:di)?cicil\p{L}*|(?:di)?angsur\p{L}*|install?ments?|asrama|dormitory|(?:for|untuk) (?:the |your )?(?:facilit\p{L}*|fasilitas|access|akses|certificate|sertifikat|training|pelatihan|materi\p{L}*|modul\p{L}*|registration|pendaftaran|enrol\p{L}*))(?!\p{L})/iu;
const givenWords = (gap: string) =>
  new RegExp(
    `(?<!\\p{L})(?:(?:di|men)?dapat(?:kan)?|menerima|memperoleh|(?:di|mem)beri(?:kan)?|menyediakan|receiv\\p{L}*|gets?|earn\\p{L}*|provid\\p{L}*|offer\\p{L}*|giv\\p{L}*|(?:we|company|kami|perusahaan)(?: will| akan)? (?:pays?|bayar|membayar)|paid an?|benefits?|fasilitas|keuntungan|kompensasi|compensation):?${gap}(?:(?!(?:with|by|dengan|untuk|for|setelah|after)(?!\\p{L}))\\p{L}+${gap}){0,4}${internFee}`,
    "iu",
  );
const givenWithAmount = givenWords(" ");
const givenInList = givenWords("[^\\p{L}\\d]+");
const regularFee = new RegExp(
  `(?<!\\p{L})(?:(?:paid|monthly) (?:monthly )?(?:internship|intern) fee|${internFee}(?: (?:is|will be|akan))? (?:provided|given|diberikan|tersedia|available)(?!\\p{L})|${internFee}.*(?:(?<!\\p{L})(?:monthly|bulanan|(?:per|setiap|tiap|each|every|a) (?:bulan|month|jam|hour|hari|day|minggu|week))|/ ?(?:bulan|bln|month|mo|jam|hour|hari|day|minggu|week))(?!\\p{L}))`,
  "iu",
);
const listedFee = new RegExp(
  `(?:^[^\\p{L}\\d]*|[,&+/:] ?|(?<!\\p{L})(?:and|dan) )${internFee}(?:[^\\p{L}\\d]*$| ?[,&+/]| (?:and|dan)(?!\\p{L}))`,
  "iu",
);

const paidWords =
  /(?<!\p{L})(?<!(?:tanpa|tidak ada|tidak dapat|tidak mendapat|tidak mendapatkan|tidak menyediakan|no|not|without) )(paid(?! (?:ads?|advertis\p{L}*|by|campaigns?|leave|media|marketing|search|social|time|traffic)(?!\p{L}))|dibayar(?! oleh peserta)|digaji|(?:magang|internship|intern) (?:\p{L}+ ){0,3}berbayar|uang saku(?! (?:belum|tidak)(?!\p{L}))|stipends?|allowances?|internship fees?|honorarium|(?:dapat|mendapat|mendapatkan|menerima) (?:gaji|upah|bayaran|honor|insentif)|(?:gaji|insentif) (?:bulanan|kompetitif|menarik)|(?:monthly|competitive) salary)(?!\p{L})/iu;
const unpaidWords =
  /(?<!\p{L})((?:un|non|not)[ -]*paid|tidak (?:di ?bayar|di ?gaji|berbayar)|(?:tanpa|tidak ada) (?:bayaran|gaji))(?!\p{L})/iu;

// Teks yang disalin dari web sering membawa strip khusus dan karakter tak terlihat
const plainText = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\p{Pd}\u2212]/gu, "-")
    .replace(/\s+/g, " ");

const textOf = (job: Job) =>
  [job.title, job.description, job.descriptionOriginal]
    .filter(Boolean)
    .join("\n");

function findWords(rawText: string, words: RegExp) {
  const text = plainText(rawText);
  const found = words.exec(text);
  if (!found) return null;
  const line = text
    .slice(Math.max(0, found.index - 40), found.index + found[0].length + 40)
    .trim();
  return `Ada kata “${found[0]}” di “${line}”.`;
}

function sentencesIn(text: string) {
  const sentences: string[] = [];
  const parts = text
    .replace(/(internship|intern|paid|monthly)\s+(?=fees?\b)/gi, "$1 ")
    .split(/\n|[;•]|(?<!\brp)[.!?](?=\s|$)/i)
    .map((part) => plainText(part).trim())
    .filter(Boolean);
  for (const part of parts) {
    const last = sentences.at(-1);
    // Kalimat yang terpotong setelah “internship fee” dibaca bersama lanjutannya
    const isContinued =
      last &&
      endsWithInternFee.test(last) &&
      /^[^-*]/.test(part) &&
      (chargeWords.test(part) || amountWords.test(part));
    if (isContinued) sentences.splice(-1, 1, `${last} ${part}`);
    else sentences.push(part);
  }
  return sentences;
}

function mayChargeIntern(sentence: string) {
  if (!internFeeWords.test(sentence)) return false;
  if (chargeWords.test(sentence)) return true;
  if (regularFee.test(sentence)) return false;
  return amountWords.test(sentence)
    ? !givenWithAmount.test(sentence)
    : !givenInList.test(sentence) && !listedFee.test(sentence);
}

export const isUnclearPay = (quote?: string) =>
  sentencesIn(quote ?? "").some(mayChargeIntern);

function findFee(job: Job) {
  if (job.evidence?.mentionsFee) {
    return "Halaman LinkedIn-nya menyebut biaya. Baca dulu di sana.";
  }
  return (
    findWords(textOf(job), feeWords) ??
    findWords(
      sentencesIn(textOf(job)).find(mayChargeIntern) ?? "",
      internFeeWords,
    ) ??
    (job.evidence?.isFeeUnclear
      ? "AI tidak yakin soal biayanya. Baca dulu halamannya."
      : null)
  );
}

export const mentionsFee = (job: Job) => findFee(job) !== null;

function findPaid(job: Job) {
  if (job.evidence?.pay && !isUnclearPay(job.evidence.pay)) {
    return "Tertulis dibayar, tanpa angka yang pasti.";
  }
  if (job.evidence?.mentionsPay) {
    return "Halaman LinkedIn-nya menyebut dibayar, tanpa angka.";
  }
  for (const sentence of sentencesIn(textOf(job))) {
    // “Biaya pendaftaran dibayar saat wawancara” bukan bayaran untuk peserta
    const isCharge =
      mayChargeIntern(sentence) ||
      (feeWords.test(sentence) && /(?<!\p{L})(paid|dibayar)/iu.test(sentence));
    const found = isCharge ? null : findWords(sentence, paidWords);
    if (found) return found;
  }
  return null;
}

export const mentionsPay = (job: Job) => findPaid(job) !== null;

export const isStale = (
  job: Pick<Job, "closesAt" | "publishedAt">,
  now: Date,
) =>
  !job.closesAt &&
  !!job.publishedAt &&
  daysBetween(dateInWib(job.publishedAt), dateInWib(now)) > OLD_AFTER_DAYS;

const quoteText = (quote?: string) => (quote ? ` Kutipannya: “${quote}”.` : "");

function linkedInSourceText(job: Job) {
  if (!job.foundVia) return "Hanya ada di LinkedIn.";
  return job.needsOfficialSearch
    ? "Situs resminya belum sempat dicari."
    : "Situs resminya tidak ditemukan.";
}

export function checkRules(job: Job, now: Date): Rule[] {
  const fee = findFee(job);
  const unpaid = findWords(textOf(job), unpaidWords);
  const pay = isUnclearPay(job.evidence?.pay) ? null : payText(job, "long");
  const paid = findPaid(job);
  const field = [
    ...job.roleGroups.map((group) => roleGroupText[group]),
    ...job.skills,
  ].join(", ");
  const oldSince =
    job.publishedAt && isStale(job, now)
      ? dateText(dateInWib(job.publishedAt), "numeric")
      : null;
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
      text:
        (pay
          ? `Tertulis ${pay}.`
          : paid
            ? `${paid} Tampil sebagai Paid.`
            : job.evidence?.pay
              ? "Kalimatnya bisa berarti peserta yang membayar."
              : "Tidak ada kalimat yang menyebut dibayar.") +
        quoteText(job.evidence?.pay),
      status: pay || paid ? "passed" : "check",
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
      text:
        (job.closesAt
          ? `${isClosed ? "Sudah tutup" : "Tutup"} ${dateText(job.closesAt, "numeric")}.`
          : oldSince
            ? `Tayang sejak ${oldSince}, dan tanggal tutupnya tidak ditulis. Pastikan masih buka.`
            : "Tanggal tutup tidak ditulis. Hilang otomatis setelah 30 hari.") +
        quoteText(job.evidence?.closesAt),
      status: isClosed ? "broken" : oldSince ? "check" : "passed",
    },
    {
      code: "A9",
      name: "Sumber tercatat",
      text: isOnLinkedIn(job.sourceUrl)
        ? linkedInSourceText(job)
        : job.applyVia === "company"
          ? `Situs resmi ${job.sourceName}.`
          : `${job.sourceName}.`,
      status: isOnLinkedIn(job.sourceUrl) ? "check" : "passed",
    },
  ];
}
