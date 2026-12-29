import {
  and,
  arrayContains,
  arrayOverlaps,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import {
  choices,
  type FilterGroup,
  type JobQuery,
  MAX_SEARCH_WORDS,
} from "../lib/job-query.ts";
import { db } from "./index.ts";
import { companies, exchangeRates, jobs } from "./schema.ts";

const PAGE_SIZE = 12;

export const isCurrent = sql`case
  when ${jobs.closesAt} is null then ${jobs.lastCheckedAt} >= now() - interval '30 days'
  else ${jobs.closesAt} >= (now() at time zone 'Asia/Jakarta')::date
end`;
export const isOpen = sql`${jobs.status} = 'published' and ${isCurrent}`;

const postedAt = sql<Date>`coalesce(${jobs.postedAt}, ${jobs.publishedAt})`;

const pay = sql`coalesce(${jobs.payMin}, ${jobs.payMax})`;
// Hanya untuk urutan dan saringan: bayaran per jam dianggap 160 jam sebulan
const monthlyPayInIdr = sql`${pay}
  * case ${jobs.payPeriod}
      when 'hour' then 160
      when 'total' then 1.0 / greatest(${jobs.durationMinMonths}, 1)
      else 1
    end
  * case when ${jobs.payCurrency} = 'IDR' then 1 else ${exchangeRates.rateToIdr} end`;

const shortest = sql`coalesce(${jobs.durationMinMonths}, ${jobs.durationMaxMonths})`;
const longest = sql`coalesce(${jobs.durationMaxMonths}, ${jobs.durationMinMonths})`;

const cityGroup = sql<string>`case
  when ${jobs.city} ~* '\\m(jakarta|bogor|depok|tangerang|bekasi)\\M' then 'Jabodetabek'
  else ${jobs.city}
end`;

const filters: Record<
  Exclude<FilterGroup, "kota">,
  (value: string) => SQL | undefined
> = {
  posisi: (value) =>
    arrayContains(jobs.roleGroups, [
      value as (typeof jobs.roleGroups._.data)[number],
    ]),
  mode: (value) => sql`${jobs.workMode} = ${value}`,
  tayang: (days) => sql`${postedAt} >= now() - ${days}::int * interval '1 day'`,
  bayaran: (value) =>
    ({
      "4-ke-atas": sql`${monthlyPayInIdr} >= 4000000`,
      "2-4": sql`${monthlyPayInIdr} >= 2000000 and ${monthlyPayInIdr} < 4000000`,
      "di-bawah-2": sql`${monthlyPayInIdr} < 2000000`,
      "tanpa-angka": sql`${pay} is null`,
    })[value],
  lama: (value) =>
    ({
      "sampai-3": sql`${shortest} <= 3`,
      "4-6": sql`${shortest} <= 6 and ${longest} >= 4`,
      "lebih-6": sql`${longest} > 6`,
    })[value],
  loker: () => eq(jobs.applyVia, "company"),
};

const search = (text: string) =>
  text
    .split(" ")
    .slice(0, MAX_SEARCH_WORDS)
    .map((word) => {
      const pattern = `%${word.replace(/[\\%_]/g, "\\$&")}%`;
      return or(ilike(jobs.title, pattern), ilike(companies.name, pattern));
    });

function matches(query: JobQuery, ignored?: FilterGroup) {
  const groups = Object.keys(filters) as (keyof typeof filters)[];
  return and(
    isOpen,
    ...search(query.cari),
    ignored !== "kota" && query.kota.length > 0
      ? inArray(cityGroup, query.kota)
      : undefined,
    ...groups
      .filter((group) => group !== ignored)
      .map((group) => or(...query[group].map(filters[group]))),
  );
}

const orders = {
  terbaru: [],
  bayaran: [sql`${monthlyPayInIdr} desc nulls last`],
  tutup: [asc(jobs.closesAt)],
};

const countIf = (condition: SQL | undefined) =>
  sql`count(*) filter (where ${condition})`.mapWith(Number);

const countedGroups = ["posisi", "mode", "tayang", "bayaran", "lama"] as const;

// Angka di setiap pilihan mengikuti saringan lain, tetapi tidak saringannya sendiri
async function countOptions(query: JobQuery) {
  const options = countedGroups.flatMap((group) =>
    choices[group].map((value) => ({ group, value })),
  );
  const [[counts], cities] = await Promise.all([
    db
      .select(
        Object.fromEntries(
          options.map(({ group, value }) => [
            `${group}.${value}`,
            countIf(and(matches(query, group), filters[group](value))),
          ]),
        ),
      )
      .from(jobs)
      .innerJoin(companies, eq(companies.id, jobs.companyId))
      .leftJoin(exchangeRates, eq(exchangeRates.currency, jobs.payCurrency))
      .where(isOpen),
    db
      .select({
        value: cityGroup,
        count: countIf(matches(query, "kota")).as("count"),
      })
      .from(jobs)
      .innerJoin(companies, eq(companies.id, jobs.companyId))
      .leftJoin(exchangeRates, eq(exchangeRates.currency, jobs.payCurrency))
      .where(and(isOpen, sql`${jobs.city} is not null`))
      .groupBy(sql`1`)
      .orderBy(sql`2 desc, 1`),
  ]);
  const counted = (group: (typeof countedGroups)[number]) =>
    choices[group].map((value) => ({
      value,
      count: counts[`${group}.${value}`],
    }));

  return {
    posisi: counted("posisi"),
    mode: counted("mode"),
    kota: cities,
    tayang: counted("tayang"),
    bayaran: counted("bayaran"),
    lama: counted("lama"),
  };
}

export type FilterOptions = Awaited<ReturnType<typeof countOptions>>;

const cardColumns = {
  id: jobs.id,
  slug: jobs.slug,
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
  postedAt: postedAt.mapWith(jobs.postedAt),
  companyName: companies.name,
  companyLogoPath: companies.logoPath,
};

export async function listOpenJobs(query: JobQuery) {
  const [[{ total }], options] = await Promise.all([
    db
      .select({ total: count() })
      .from(jobs)
      .innerJoin(companies, eq(companies.id, jobs.companyId))
      .leftJoin(exchangeRates, eq(exchangeRates.currency, jobs.payCurrency))
      .where(matches(query)),
    countOptions(query),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.halaman, pageCount);
  const offset = (page - 1) * PAGE_SIZE;

  const items = await db
    .select(cardColumns)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .leftJoin(exchangeRates, eq(exchangeRates.currency, jobs.payCurrency))
    .where(matches(query))
    .orderBy(...orders[query.urut], desc(postedAt), desc(jobs.id))
    .limit(PAGE_SIZE)
    .offset(offset);

  return { items, options, total, page, pageCount, offset };
}

export async function listOpenJobSlugs() {
  const rows = await db.select({ slug: jobs.slug }).from(jobs).where(isOpen);
  return rows.map(({ slug }) => slug);
}

export type ListedJob = Awaited<
  ReturnType<typeof listOpenJobs>
>["items"][number];

export async function getPublishedJob(slug: string) {
  const [job] = await db
    .select({
      ...cardColumns,
      roleGroups: jobs.roleGroups,
      sourceLanguage: jobs.sourceLanguage,
      description: jobs.description,
      descriptionOriginal: jobs.descriptionOriginal,
      sourceName: jobs.sourceName,
      sourceUrl: jobs.sourceUrl,
      applyUrl: jobs.applyUrl,
      applyVia: jobs.applyVia,
      lastCheckedAt: jobs.lastCheckedAt,
      isOpen: sql<boolean>`${isOpen}`,
      companyDescription: companies.description,
      companyWebsiteUrl: companies.websiteUrl,
    })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    // PostgreSQL menolak huruf NUL di dalam teks
    .where(
      and(
        eq(jobs.slug, slug.replaceAll("\0", "")),
        eq(jobs.status, "published"),
      ),
    );
  return job;
}

export type JobDetail = NonNullable<
  Awaited<ReturnType<typeof getPublishedJob>>
>;

export const listSimilarOpenJobs = ({ roleGroups }: JobDetail) =>
  db
    .select(cardColumns)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(isOpen)
    .orderBy(
      ...(roleGroups.length > 0
        ? [desc(arrayOverlaps(jobs.roleGroups, roleGroups))]
        : []),
      desc(postedAt),
      desc(jobs.id),
    )
    .limit(3);
