import type { useTranslations } from "next-intl";
import type { jobs } from "@/db/schema";
import { dateInWib, daysBetween } from "./wib";

type Job = typeof jobs.$inferSelect;
export type Translate = ReturnType<typeof useTranslations<"JobCard">>;

const CLOSING_SOON_DAYS = 7;
const NEW_DAYS = 2;

export function getMarker(
  job: Pick<Job, "closesAt"> & { publishedAt: Date },
  now: Date,
) {
  const today = dateInWib(now);
  if (job.closesAt) {
    const days = daysBetween(today, job.closesAt);
    if (days <= CLOSING_SOON_DAYS)
      return { kind: "closingSoon", days } as const;
  }
  if (daysBetween(dateInWib(job.publishedAt), today) <= NEW_DAYS) {
    return { kind: "new" } as const;
  }
  return job.closesAt
    ? ({ kind: "closesOn", date: new Date(job.closesAt) } as const)
    : null;
}

export const dateText = (
  date: Date | string,
  locale: string,
  year?: "numeric",
) =>
  new Date(date).toLocaleDateString(locale === "en" ? "en-GB" : "id", {
    day: "numeric",
    month: "long",
    year,
    timeZone: "UTC",
  });

export function postedText(publishedAt: Date, now: Date, t: Translate) {
  return t("posted", {
    days: daysBetween(dateInWib(publishedAt), dateInWib(now)),
    hours: Math.floor((now.getTime() - publishedAt.getTime()) / 3_600_000),
  });
}

export function locationText(
  { city, workMode }: Pick<Job, "city" | "workMode">,
  t: Translate,
) {
  if (city) return { place: city, mode: t(`workMode.${workMode}`) };
  if (workMode === "wfh_id" || workMode === "wfh_global") {
    return { place: t("fromHome"), mode: t(`fromHomeMode.${workMode}`) };
  }
  return { place: t("noCity"), mode: t(`workMode.${workMode}`) };
}

function amountText(
  {
    payMin,
    payMax,
    payCurrency,
  }: Pick<Job, "payMin" | "payMax" | "payCurrency">,
  t: Translate,
  locale: string,
) {
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    roundingMode: "floor",
  });
  const amounts = [...new Set([payMin, payMax])].filter((pay) => pay !== null);

  if (payCurrency !== "IDR") {
    return `${payCurrency} ${amounts.map((pay) => number.format(pay)).join("–")}`;
  }

  const parts = amounts.map((pay) => {
    if (pay >= 1_000_000) {
      return {
        unit: "million",
        value: number.format(pay / 1_000_000),
      } as const;
    }
    return { unit: "thousand", value: number.format(pay / 1_000) } as const;
  });
  const [first, last] = [parts[0], parts[parts.length - 1]];

  return first.unit === last.unit
    ? `Rp${t(first.unit, { amount: parts.map((part) => part.value).join("–") })}`
    : `Rp${parts.map((part) => t(part.unit, { amount: part.value })).join("–")}`;
}

export function payText(
  job: Pick<Job, "payMin" | "payMax" | "payCurrency" | "payPeriod">,
  t: Translate,
  locale: string,
  period: "payPeriod" | "payPeriodLong" = "payPeriod",
) {
  if (!job.payPeriod || (job.payMin === null && job.payMax === null))
    return null;
  const amount = t(`${period}.${job.payPeriod}`, {
    amount: amountText(job, t, locale),
  });
  if (job.payMax === null) return t("payFrom", { amount });
  if (job.payMin === null) return t("payUpTo", { amount });
  return amount;
}

export function durationText(
  job: Pick<Job, "durationMinMonths" | "durationMaxMonths">,
  t: Translate,
) {
  const months = [
    ...new Set([job.durationMinMonths, job.durationMaxMonths]),
  ].filter((month) => month !== null);
  return months.length > 0
    ? t("duration", { range: months.join("–"), months: Math.max(...months) })
    : null;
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
  t: Translate,
  locale: string,
) {
  const duration = durationText(job, t);
  const pay = payText(job, t, locale);

  if (!duration) return pay ?? t("paid");
  return pay ? `${duration}, ${pay}` : `${duration} (${t("paid")})`;
}
