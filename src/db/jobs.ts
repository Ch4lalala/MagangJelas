import { asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "./index.ts";
import { companies, exchangeRates, jobs } from "./schema.ts";

const PAGE_SIZE = 12;

const isOpen = sql`${jobs.status} = 'published' and case
  when ${jobs.closesAt} is null then ${jobs.lastCheckedAt} >= now() - interval '30 days'
  else ${jobs.closesAt} >= (now() at time zone 'Asia/Jakarta')::date
end`;

// Hanya untuk urutan: bayaran per jam dianggap 160 jam sebulan
const monthlyPayInIdr = sql`coalesce(${jobs.payMin}, ${jobs.payMax})
  * case ${jobs.payPeriod}
      when 'hour' then 160
      when 'total' then 1.0 / greatest(${jobs.durationMinMonths}, 1)
      else 1
    end
  * case when ${jobs.payCurrency} = 'IDR' then 1 else ${exchangeRates.rateToIdr} end`;

const orders = {
  terbaru: [],
  bayaran: [sql`${monthlyPayInIdr} desc nulls last`],
  tutup: [asc(jobs.closesAt)],
};

export type Sort = keyof typeof orders;
export const sorts = Object.keys(orders) as Sort[];

export async function listOpenJobs(sort: Sort, requestedPage: number) {
  const [{ total }] = await db
    .select({ total: count() })
    .from(jobs)
    .where(isOpen);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const offset = (page - 1) * PAGE_SIZE;

  const items = await db
    .select({
      id: jobs.id,
      title: jobs.title,
      city: jobs.city,
      workMode: jobs.workMode,
      durationMinMonths: jobs.durationMinMonths,
      durationMaxMonths: jobs.durationMaxMonths,
      payMin: jobs.payMin,
      payMax: jobs.payMax,
      payCurrency: jobs.payCurrency,
      payPeriod: jobs.payPeriod,
      skills: jobs.skills,
      closesAt: jobs.closesAt,
      publishedAt: sql<Date>`${jobs.publishedAt}`.mapWith(jobs.publishedAt),
      companyName: companies.name,
      companyLogoPath: companies.logoPath,
    })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .leftJoin(exchangeRates, eq(exchangeRates.currency, jobs.payCurrency))
    .where(isOpen)
    .orderBy(...orders[sort], desc(jobs.publishedAt), desc(jobs.id))
    .limit(PAGE_SIZE)
    .offset(offset);

  return { items, total, page, pageCount, offset };
}

export type ListedJob = Awaited<
  ReturnType<typeof listOpenJobs>
>["items"][number];
