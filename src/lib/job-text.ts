import type { jobs, reports } from "@/db/schema";
import { dateInWib, daysBetween } from "./wib.ts";

type Job = typeof jobs.$inferSelect;

const CLOSING_SOON_DAYS = 7;
const NEW_DAYS = 2;

export function getMarker(
  job: Pick<Job, "closesAt"> & { postedAt: Date },
  now: Date,
) {
  const today = dateInWib(now);
  if (job.closesAt) {
    const days = daysBetween(today, job.closesAt);
    if (days < 0) {
      return { kind: "closesOn", date: new Date(job.closesAt) } as const;
    }
    if (days <= CLOSING_SOON_DAYS)
      return { kind: "closingSoon", days } as const;
  }
  if (daysBetween(dateInWib(job.postedAt), today) <= NEW_DAYS) {
    return { kind: "new" } as const;
  }
  return job.closesAt
    ? ({ kind: "closesOn", date: new Date(job.closesAt) } as const)
    : null;
}

export const dateText = (date: Date | string, year?: "numeric") =>
  new Date(date).toLocaleDateString("id", {
    day: "numeric",
    month: "long",
    year,
    timeZone: "UTC",
  });

export const shortDateText = (date: string) =>
  new Date(date).toLocaleDateString("id", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export const closedDateText = (closesAt: string, now: Date) =>
  dateText(
    closesAt,
    closesAt.slice(0, 4) === dateInWib(now).slice(0, 4) ? undefined : "numeric",
  );

export function daysLeftText(days: number) {
  if (days === 0) return "hari ini";
  return days === 1 ? "besok" : `${days} hari lagi`;
}

export function agoText(date: Date, now: Date) {
  const days = daysBetween(dateInWib(date), dateInWib(now));
  if (days > 1) return `${days} hari lalu`;
  if (days === 1) return "kemarin";
  const hours = Math.floor((now.getTime() - date.getTime()) / 3_600_000);
  return hours === 0 ? "baru saja" : `${hours} jam lalu`;
}

export const roleGroupText: Record<Job["roleGroups"][number], string> = {
  software_engineer: "Software Engineer",
  mobile: "Mobile",
  game: "Game",
  ai_ml: "AI/ML",
  data: "Data",
  devops_cloud: "DevOps/Cloud",
  cyber_security: "Cyber Security",
  ui_ux: "UI/UX",
  qa: "QA",
  it_support: "IT Support",
  product: "Product",
};

export const reportReasonText: Record<
  typeof reports.$inferSelect.reason,
  string
> = {
  asks_money: "Meminta uang dari pelamar",
  suspicious: "Mencurigakan atau penipuan",
  wrong_info: "Infonya salah atau tidak sesuai",
  closed: "Sudah tutup",
  other: "Alasan lain",
};

export const workModeText: Record<Job["workMode"], string> = {
  wfo: "WFO",
  hybrid: "Hybrid",
  wfh_id: "WFH Indonesia",
  wfh_global: "WFH global",
  unknown: "mode kerja belum ditulis",
};

export const applicantText: Record<Job["applicants"][number], string> = {
  student: "Mahasiswa aktif",
  fresh_graduate: "Fresh graduate",
};

export function locationText({
  city,
  workMode,
}: Pick<Job, "city" | "workMode">) {
  const isFromHome = workMode === "wfh_id" || workMode === "wfh_global";
  return {
    place: city ?? (isFromHome ? "Dari rumah" : "Kota belum ditulis"),
    mode: workModeText[workMode],
  };
}

const number = new Intl.NumberFormat("id", {
  maximumFractionDigits: 2,
  roundingMode: "floor",
});

function amountText({
  payMin,
  payMax,
  payCurrency,
}: Pick<Job, "payMin" | "payMax" | "payCurrency">) {
  const amounts = [...new Set([payMin, payMax])].filter((pay) => pay !== null);

  if (payCurrency !== "IDR") {
    return `${payCurrency} ${amounts.map((pay) => number.format(pay)).join("–")}`;
  }

  const parts = amounts.map((pay) =>
    pay >= 1_000_000
      ? { unit: "juta", value: number.format(pay / 1_000_000) }
      : { unit: "ribu", value: number.format(pay / 1_000) },
  );
  const [first, last] = [parts[0], parts[parts.length - 1]];

  return first.unit === last.unit
    ? `Rp${parts.map((part) => part.value).join("–")} ${first.unit}`
    : `Rp${parts.map((part) => `${part.value} ${part.unit}`).join("–")}`;
}

const periodText = {
  short: { hour: "/jam", month: "/bulan", total: " total" },
  long: { hour: " per jam", month: " per bulan", total: " total" },
};

export function payText(
  job: Pick<Job, "payMin" | "payMax" | "payCurrency" | "payPeriod">,
  length: keyof typeof periodText = "short",
) {
  if (!job.payPeriod || (job.payMin === null && job.payMax === null))
    return null;
  const amount = amountText(job) + periodText[length][job.payPeriod];
  if (job.payMax === null) return `mulai ${amount}`;
  if (job.payMin === null) return `sampai ${amount}`;
  return amount;
}

export function durationText(
  job: Pick<Job, "durationMinMonths" | "durationMaxMonths">,
) {
  const months = [
    ...new Set([job.durationMinMonths, job.durationMaxMonths]),
  ].filter((month) => month !== null);
  return months.length > 0 ? `${months.join("–")} bulan` : null;
}

export function termsText(
  job: Pick<
    Job,
    | "durationMinMonths"
    | "durationMaxMonths"
    | "payMin"
    | "payMax"
    | "payCurrency"
    | "payPeriod"
  >,
) {
  const duration = durationText(job);
  const pay = payText(job);

  if (!duration) return pay ?? "Dibayar";
  return pay ? `${duration}, ${pay}` : `${duration} (Dibayar)`;
}

export const gmailLink = (address: string, subject: string) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(address)}&su=${encodeURIComponent(subject)}`;

export const mailtoLink = (address: string, subject: string) =>
  `mailto:${address}?subject=${encodeURIComponent(subject)}`;
