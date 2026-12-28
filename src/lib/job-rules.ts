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
  /(?<!\p{L})(biaya|deposit|iuran|kontribusi peserta|(?<!(?:internship|intern|paid|monthly) )fees?|pendaftaran berbayar|uang (?:jaminan|muka|pangkal|pendaftaran)|(?:dibayar|ditanggung|dilunasi|ditransfer)(?:kan)?(?: oleh)? peserta|(?:wajib|harus) (?:di|mem)?bayar(?:kan)?|(?:wajib|harus) (?:di|men)?transfer|must be (?:paid|transferred)|paid by (?:the |each )?(?:interns?|participants?|students?)|(?:interns?|participants?|students?|you) (?:must|have to|need to|are required to) pay)(?!\p{L})/iu;

// “Internship fee” bisa uang untuk peserta, bisa juga uang dari peserta. Jadi hanya lolos kalau semua kata di kalimatnya dikenal, selebihnya admin yang memastikan
const internFee =
  "(?<!\\p{L})(?:(?:paid|monthly|competitive|attractive) )*(?:internship|intern|paid|monthly) fees?(?!\\p{L})";
const internFeeWords = new RegExp(internFee, "iu");
const endsWithInternFee = new RegExp(`${internFee}[^\\p{L}\\d]*$`, "iu");
const givenPhrases =
  /(?<!\p{L})(?:(?:(?:you|kamu|anda|interns?|peserta|mahasiswa)(?:'ll)? )?(?:(?:will|akan|also|juga) )*(?:receives?|gets?|earns?|menerima|mendapat(?:kan)?|dapat(?:kan)?|memperoleh)|(?:we|kami|(?:the |our )?company|perusahaan)(?:'ll)? (?:(?:will|akan|also|juga) )*(?:gives?|provides?|offers?|pays?|memberi(?:kan)?|menyediakan|menawarkan|membayar(?:kan)?|bayar)(?: (?:you|kamu|interns?|peserta))?|(?:you|interns?)(?:'ll)? (?:(?:will|are|be) )+(?:paid|given)|(?:kamu|peserta) (?:akan )?(?:dibayar|diberi(?:kan)?)|(?:provided|given|paid|covered) by (?:the |our )?company|(?:diberikan|dibayar(?:kan)?|ditanggung) (?:oleh )?perusahaan|magang (?:ini )?(?:dibayar|berbayar))(?!\p{L})/giu;
const isGivenDirectly = new RegExp(`§ (?:\\p{L}+ ){0,3}${internFee}`, "iu");
const isPaidOrRegular =
  /(?<!\p{L})(?:paid (?:monthly )?(?:internship|intern) fee|monthly|bulanan|bulan|bln|month|mo|jam|hour|hari|day|minggu|week)(?!\p{L})/iu;
const neutralWords = new Set(
  `a an the of and plus dan serta sebesar mulai hingga sampai per setiap tiap each every is will be akan also juga
  bulan bln month mo monthly bulanan minggu week hari day jam hour rp idr usd sgd rupiah juta jt ribu rb k million
  provided given diberikan tersedia available competitive kompetitif attractive menarik
  benefit benefits fasilitas perks keuntungan kompensasi compensation what you yang kamu
  magang uang saku allowance stipend bonus transport transportasi lunch makan siang meals snack snacks coffee laptop
  certificate sertifikat e mentoring mentor mentorship bpjs insurance asuransi experience pengalaman flexible working hours`.split(
    /\s+/,
  ),
);
// Hanya untuk memutuskan apakah kalimat atau judul di sebelahnya ikut dibaca
const chargeWords =
  /(?<!\p{L})(kewajiban|obligations?|responsibility|payable|due|pay|paid by|\p{L}*bayar\p{L}*|\p{L}*tanggung\p{L}*|\p{L}*lunas\p{L}*|\p{L}*tagih\p{L}*|\p{L}*transfer\p{L}*|\p{L}*setor\p{L}*|\p{L}*cicil\p{L}*|refund\p{L}*|non-refundable|charg\p{L}*|debit|rekening|account)(?!\p{L})/iu;
const demandHeading =
  /(?<!\p{L})(\p{L}*syarat\p{L}*|requirements?|wajib|harus|must|peserta|participants?)(?!\p{L})/iu;

const paidWords =
  /(?<!\p{L})(?<!(?:tanpa|tidak ada|tidak dapat|tidak mendapat|tidak mendapatkan|tidak menyediakan|no|not|without|must be|to be|harus|wajib) )(paid(?! (?:ads?|advertis\p{L}*|by|campaigns?|leave|media|marketing|search|social|time|traffic)(?!\p{L}))|dibayar(?! oleh peserta)|digaji|(?:magang|internship|intern) (?:\p{L}+ ){0,3}berbayar|uang saku(?! (?:belum|tidak)(?!\p{L}))|stipends?|allowances?|internship fees?|honorarium|(?:dapat|mendapat|mendapatkan|menerima) (?:gaji|upah|bayaran|honor|insentif)|(?:gaji|insentif) (?:bulanan|kompetitif|menarik)|(?:monthly|competitive) salary)(?!\p{L})/iu;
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
  let heading = "";
  let lastLine = "";
  const lines = text
    .replace(/(internship|intern|paid|monthly)\s+(?=fees?\b)/gi, "$1 ")
    .split("\n")
    .map((line) => plainText(line).trim())
    .filter(Boolean);
  for (const line of lines) {
    const isItem = /^[-*•]/.test(line);
    const isUnderHeading =
      (isItem || heading.endsWith(":")) &&
      (demandHeading.test(heading) || chargeWords.test(heading));
    const parts = line
      .split(/[;•]|(?<!\brp)[.!?](?=\s|$)/i)
      .map((part) => part.trim())
      .filter(Boolean);
    for (const [index, part] of parts.entries()) {
      const last = sentences.at(-1) ?? "";
      // Kalimat sesudah “internship fee” sering menjelaskan siapa yang membayar
      const isContinued =
        index > 0
          ? internFeeWords.test(last) && chargeWords.test(part)
          : !isItem &&
            /(fees?|:)$/i.test(lastLine) &&
            endsWithInternFee.test(last) &&
            (chargeWords.test(part) ||
              /(rp|idr|usd|\$)\.? ?\d|\d[.,]\d{3}|\d{5}/i.test(part));
      if (isContinued) sentences.splice(-1, 1, `${last} ${part}`);
      else sentences.push(isUnderHeading ? `${heading} ${part}` : part);
    }
    if (!isItem) heading = line;
    lastLine = line;
  }
  return sentences;
}

function mayChargeIntern(sentence: string) {
  if (!internFeeWords.test(sentence)) return false;
  const marked = sentence.replace(/[‘’]/g, "'").replace(givenPhrases, "§");
  const others = marked
    .replace(new RegExp(internFee, "giu"), " ")
    .match(/[\p{L}']+/gu);
  if (others?.some((word) => !neutralWords.has(word.toLowerCase()))) {
    return true;
  }
  return (
    /\d/.test(sentence) &&
    !isPaidOrRegular.test(sentence) &&
    !isGivenDirectly.test(marked)
  );
}

const clearPayWords =
  /(?<!\p{L})(gaji|salary|uang saku|allowance|stipend|honorarium|insentif|baseSalary)(?!\p{L})/iu;

// Kutipan yang bisa berarti uang dari peserta tidak dianggap bayaran
export const isUnclearPay = (quote = "", text = "") =>
  sentencesIn(quote).some(
    (sentence) =>
      mayChargeIntern(sentence) ||
      (feeWords.test(sentence) && !clearPayWords.test(sentence)),
  ) ||
  (internFeeWords.test(plainText(quote)) &&
    sentencesIn(text).some(
      (sentence) => mayChargeIntern(sentence) || feeWords.test(sentence),
    ));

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
  if (job.evidence?.pay && !isUnclearPay(job.evidence.pay, textOf(job))) {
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
  const pay = isUnclearPay(job.evidence?.pay, textOf(job))
    ? null
    : payText(job, "long");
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
