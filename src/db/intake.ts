import { createHash } from "node:crypto";
import { and, eq, exists, inArray, isNull, ne, or, sql } from "drizzle-orm";
import {
  isOnCompanySite,
  isOnLinkedIn,
  sourceNameOf,
} from "../lib/job-input.ts";
import { fullSiteOf, hasSameOwner } from "../lib/site-of.ts";
import { dateInWib } from "../lib/wib.ts";
import { cityIn, figuresOnly, payIn } from "../worker/read-text.ts";
import { freeSlug, type Transaction } from "./free-slug.ts";
import { db } from "./index.ts";
import { isOpen } from "./jobs.ts";
import {
  aiUsage,
  companies,
  dailyUsage,
  jobs,
  logos,
  skippedPostings,
} from "./schema.ts";

type Company = typeof companies.$inferSelect;
type NewJob = typeof jobs.$inferInsert;

const UNREADABLE_AFTER_DAYS = 3;
const ADMIN_CHECK_LASTS_DAYS = 7;

export async function addAiUsage(usage: typeof aiUsage.$inferInsert) {
  const [{ id }] = await db
    .insert(aiUsage)
    .values(usage)
    .returning({ id: aiUsage.id });
  return id;
}

export async function aiCost(isInitialFill: boolean) {
  const [{ total }] = await db
    .select({
      total: sql`coalesce(sum(${aiUsage.costUsd}), 0)`.mapWith(Number),
    })
    .from(aiUsage)
    .where(
      and(
        eq(aiUsage.isInitialFill, isInitialFill),
        isInitialFill
          ? undefined
          : sql`${aiUsage.createdAt} >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'`,
      ),
    );
  return total;
}

// Mengembalikan urutan panggilannya hari ini, atau null kalau jatahnya habis.
// Dihitung sebelum memanggil, supaya batasnya tetap berlaku walaupun worker dimulai ulang
export async function takeFromDailyLimit(
  service: (typeof dailyUsage.$inferSelect)["service"],
  limit: number,
): Promise<number | null> {
  const [taken] = await db
    .insert(dailyUsage)
    .values({ day: dateInWib(new Date()), service, count: 1 })
    .onConflictDoUpdate({
      target: [dailyUsage.day, dailyUsage.service],
      set: { count: sql`${dailyUsage.count} + 1` },
      setWhere: sql`${dailyUsage.count} < ${limit}`,
    })
    .returning();
  return taken?.count ?? null;
}

export const listCompanies = () =>
  db.select().from(companies).orderBy(companies.id);

export async function companyFetched(id: number) {
  await db
    .update(companies)
    .set({
      fetchMethod: "careers_page",
      manualReason: null,
      failedDays: 0,
      lastCheckedAt: new Date(),
    })
    .where(eq(companies.id, id));
}

export async function companyForbids(id: number) {
  await db
    .update(companies)
    .set({ fetchMethod: "manual", manualReason: "forbidden", failedDays: 0 })
    .where(eq(companies.id, id));
}

// Dihitung sekali per hari. Mengembalikan true saat perusahaannya baru saja jadi manual.
export const companyFailed = (id: number, now: Date) =>
  db.transaction(async (tx) => {
    const [company] = await tx
      .select()
      .from(companies)
      .where(eq(companies.id, id))
      .for("update");
    const isCounted =
      company.failedDays > 0 &&
      company.lastFailedAt !== null &&
      dateInWib(company.lastFailedAt) === dateInWib(now);
    if (isCounted) return false;
    const failedDays = company.failedDays + 1;
    const isUnreadable = failedDays >= UNREADABLE_AFTER_DAYS;
    await tx
      .update(companies)
      .set({
        failedDays,
        lastFailedAt: now,
        ...(isUnreadable && {
          fetchMethod: "manual",
          manualReason: "unreadable",
        }),
      })
      .where(eq(companies.id, id));
    return isUnreadable;
  });

export async function addForbiddenCompany(name: string, websiteUrl: string) {
  await db.insert(companies).values({
    name,
    websiteUrl,
    fetchMethod: "manual",
    manualReason: "forbidden",
  });
}

export async function skipPosting(source: string, reason: string) {
  await db
    .insert(skippedPostings)
    .values({ source, reason })
    .onConflictDoNothing();
}

// Nomor atau alamat yang sudah pernah dibaca, jadi tidak perlu dibaca AI lagi, beserta alasannya dibuang
export async function listKnownPostings() {
  const [skipped, saved] = await Promise.all([
    db
      .select({
        source: skippedPostings.source,
        reason: skippedPostings.reason,
      })
      .from(skippedPostings),
    db
      .select({
        sourceName: jobs.sourceName,
        sourceUrl: jobs.sourceUrl,
        sourceJobId: jobs.sourceJobId,
      })
      .from(jobs),
  ]);
  return new Map<string, string | null>([
    ...skipped.map(({ source, reason }) => [source, reason] as const),
    ...saved.flatMap(({ sourceName, sourceUrl, sourceJobId }) =>
      [sourceUrl, sourceJobId, `${sourceName}:${sourceJobId}`].map(
        (source) => [source, null] as const,
      ),
    ),
  ]);
}

export const listTitles = () =>
  db.select({ title: jobs.title, sourceUrl: jobs.sourceUrl }).from(jobs);

const live = or(eq(jobs.status, "pending"), isOpen);

export const listLiveJobs = async (companyId: number) =>
  (
    await db
      .select({
        id: jobs.id,
        title: jobs.title,
        sourceUrl: jobs.sourceUrl,
        sourceJobId: jobs.sourceJobId,
        applyVia: jobs.applyVia,
      })
      .from(jobs)
      .where(and(eq(jobs.companyId, companyId), live))
  ).filter(isOnCompanySite);

export async function jobsSeen(ids: number[]) {
  if (ids.length === 0) return;
  await db
    .update(jobs)
    .set({ lastCheckedAt: new Date(), missingSince: null })
    .where(inArray(jobs.id, ids));
}

export async function jobMissing(id: number) {
  const marked = await db
    .update(jobs)
    .set({ missingSince: new Date() })
    .where(
      and(
        eq(jobs.id, id),
        live,
        isNull(jobs.missingSince),
        // Admin baru saja memastikan lowongannya masih buka
        or(
          isNull(jobs.verifiedByAdminAt),
          sql`${jobs.verifiedByAdminAt} < now() - ${ADMIN_CHECK_LASTS_DAYS} * interval '1 day'`,
        ),
      ),
    )
    .returning({ id: jobs.id });
  return marked.length > 0;
}

export const listCompaniesWithoutLogo = () =>
  db
    .select()
    .from(companies)
    .where(
      and(
        isNull(companies.logoPath),
        ne(companies.status, "blocked"),
        exists(
          db
            .select()
            .from(jobs)
            .where(and(eq(jobs.companyId, companies.id), live)),
        ),
      ),
    )
    .orderBy(companies.id);

export async function saveLogo(tx: Transaction, content: Buffer) {
  const hash = createHash("sha256").update(content).digest("hex").slice(0, 32);
  const path = `/logo/${hash}.webp`;
  await tx.insert(logos).values({ path, content }).onConflictDoNothing();
  return path;
}

// Logo yang sudah dipasang admin tidak ditimpa
export const addFoundLogo = (companyId: number, content: Buffer) =>
  db.transaction(async (tx) => {
    await tx
      .update(companies)
      .set({ logoPath: await saveLogo(tx, content) })
      .where(and(eq(companies.id, companyId), isNull(companies.logoPath)));
  });

export const listDueOfficialSearches = () =>
  db
    .select({ job: jobs, company: companies })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(jobs.needsOfficialSearch, true), eq(jobs.status, "pending")));

export async function officialSearchDone(id: number) {
  await db
    .update(jobs)
    .set({ needsOfficialSearch: false })
    .where(eq(jobs.id, id));
}

type FoundCompany = {
  id?: number;
  name: string;
  websiteUrl: string | null;
  careersUrl: string | null;
  // Alamat situsnya memuat nama perusahaannya
  isNameInSite?: boolean;
};

const companyKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\b(pt|cv|tbk|persero|group|indonesia|inc|ltd|pte)\b/g, "")
    .replace(/[^\p{L}\d]/gu, "") || name.toLowerCase();

export const isSameCompany = (one: string, other: string) =>
  companyKey(one) === companyKey(other);

export const isSameSite = (company: Company, address: string) =>
  [company.websiteUrl, company.careersUrl].some(
    (url) => url && hasSameOwner(url, address),
  );

async function findOrAddCompany(
  tx: Transaction,
  found: FoundCompany,
  replaces?: number,
) {
  const known = await tx.select().from(companies).orderBy(companies.id);
  const { id, websiteUrl, isNameInSite, ...rest } = found;
  const byId = known.find((company) => company.id === id);
  if (byId) return byId;
  // Perusahaan yang sudah dipercaya admin tidak boleh dipakai nama lain
  const bySite =
    websiteUrl &&
    known.find(
      (company) =>
        isSameSite(company, websiteUrl) &&
        (company.status === "blocked" ||
          isSameCompany(company.name, found.name) ||
          // Situs yang melarang bot dicatat dengan alamatnya, bukan nama perusahaannya
          (company.status === "new" &&
            company.name !== fullSiteOf(company.websiteUrl ?? websiteUrl))),
    );
  if (bySite) return bySite;

  const namesake = known.find((company) =>
    isSameCompany(company.name, found.name),
  );
  if (namesake && !websiteUrl) return namesake;
  // Nama mudah ditiru, jadi alamat situs yang tidak memuat nama itu hanya diisi
  // kalau belum ada lowongan lain yang ikut terpengaruh
  if (namesake && !namesake.websiteUrl) {
    const [otherJob] = isNameInSite
      ? []
      : await tx
          .select({ id: jobs.id })
          .from(jobs)
          .where(
            and(
              eq(jobs.companyId, namesake.id),
              replaces ? ne(jobs.id, replaces) : undefined,
            ),
          )
          .limit(1);
    const [updated] = otherJob
      ? []
      : await tx
          .update(companies)
          .set({ websiteUrl, careersUrl: found.careersUrl })
          .where(
            and(eq(companies.id, namesake.id), eq(companies.status, "new")),
          )
          .returning();
    if (updated) return updated;
  }
  const [added] = await tx
    .insert(companies)
    .values({
      ...rest,
      websiteUrl,
      name:
        namesake && websiteUrl
          ? `${found.name} (${fullSiteOf(websiteUrl)})`
          : found.name,
    })
    .returning();
  return added;
}

export const sameTitle = (title: string) =>
  sql`regexp_replace(lower(${jobs.title}), '[^a-z0-9]+', '', 'g') = regexp_replace(lower(${title}), '[^a-z0-9]+', '', 'g')`;

export type FoundJob = Omit<
  NewJob,
  | "id"
  | "slug"
  | "companyId"
  | "status"
  | "sourceName"
  | "applyUrl"
  | "applyVia"
  | "postedAt"
  | "publishedAt"
> & {
  company: FoundCompany;
  publishedOn: string | null;
  // Lowongan LinkedIn yang situs resminya baru ketemu
  replaces?: number;
  linkedIn?: Pay;
};

type Pay = Pick<
  NewJob,
  "payMin" | "payMax" | "payCurrency" | "payPeriod" | "evidence"
>;

// Bayaran di situs resmi diutamakan. Yang dari LinkedIn hanya mengisi kalau di sana tidak ada angkanya
function payFromLinkedIn(official: Pay, linkedIn: Pay, now: Date) {
  const { pay } = figuresOnly(linkedIn.evidence ?? {}, null, now);
  const mentionsPay = linkedIn.evidence?.mentionsPay;
  if (official.payMin || payIn(official.evidence?.pay ?? "")) return {};
  return {
    ...(linkedIn.payMin && {
      payMin: linkedIn.payMin,
      payMax: linkedIn.payMax,
      payCurrency: linkedIn.payCurrency,
      payPeriod: linkedIn.payPeriod,
    }),
    evidence: {
      ...official.evidence,
      ...(pay && { pay: `LinkedIn: ${pay}` }),
      ...(mentionsPay && { mentionsPay }),
    },
  };
}

// Worker hanya bisa membuat lowongan yang menunggu diperiksa
export const addFoundJob = (
  {
    company: foundCompany,
    publishedOn,
    replaces,
    linkedIn,
    ...found
  }: FoundJob,
  usageIds: number[],
) =>
  db.transaction(async (tx) => {
    const company = await findOrAddCompany(tx, foundCompany, replaces);
    if (company.status === "blocked") return "blocked";

    const applyVia = isOnLinkedIn(found.sourceUrl) ? "job_board" : "company";
    const twins = await tx
      .select()
      .from(jobs)
      .where(
        and(
          live,
          or(
            replaces ? eq(jobs.id, replaces) : undefined,
            and(
              eq(jobs.companyId, company.id),
              sameTitle(found.title),
              found.city
                ? or(isNull(jobs.city), eq(jobs.city, found.city))
                : undefined,
            ),
          ),
        ),
      )
      .for("update");
    // Situs perusahaan diutamakan, jadi hanya kalah oleh sesama situs perusahaan
    const isRepeated = twins.some(
      (twin) => applyVia === "job_board" || !isOnLinkedIn(twin.sourceUrl),
    );
    if (isRepeated) return "duplicate";

    const now = new Date();
    const waitingTwin = twins.find(({ status }) => status === "pending");
    // Sampai di sini, yang kembar pasti dari LinkedIn
    const onLinkedIn = linkedIn ?? waitingTwin ?? twins[0];
    const values = {
      ...found,
      ...(onLinkedIn && payFromLinkedIn(found, onLinkedIn, now)),
      // Isi LinkedIn tidak boleh tersimpan, apa pun jawaban AI
      ...(applyVia === "job_board" && {
        description: null,
        descriptionOriginal: null,
        city: cityIn(found.city ?? ""),
        evidence: {
          ...figuresOnly(found.evidence ?? {}, found.closesAt, now),
          ...(found.evidence?.mentionsFee && { mentionsFee: true }),
          ...(found.evidence?.mentionsPay && { mentionsPay: true }),
          ...(found.evidence?.isFeeUnclear && { isFeeUnclear: true }),
        },
      }),
      companyId: company.id,
      sourceName: sourceNameOf(found.sourceUrl, applyVia, company.name),
      applyUrl: found.sourceUrl,
      // Alamat email diisi admin sendiri, jadi tidak ditimpa
      applyVia: waitingTwin?.applyVia === "email" ? "email" : applyVia,
      postedAt:
        publishedOn && publishedOn <= dateInWib(now)
          ? new Date(`${publishedOn}T00:00:00+07:00`)
          : null,
      lastCheckedAt: now,
      needsOfficialSearch: found.needsOfficialSearch ?? false,
      slug: await freeSlug(
        tx,
        waitingTwin?.id ?? null,
        `${found.title} ${company.name}`,
      ),
    } satisfies NewJob;

    const [job] = waitingTwin
      ? await tx
          .update(jobs)
          .set(values)
          .where(eq(jobs.id, waitingTwin.id))
          .returning({ id: jobs.id })
      : await tx
          .insert(jobs)
          .values(values)
          .onConflictDoNothing()
          .returning({ id: jobs.id });
    if (!job) return "duplicate";
    if (waitingTwin) {
      await tx
        .insert(skippedPostings)
        .values({
          source: `${waitingTwin.sourceName}:${waitingTwin.sourceJobId}`,
          reason: "ada di situs resminya",
        })
        .onConflictDoNothing();
    }
    if (usageIds.length > 0) {
      await tx
        .update(aiUsage)
        .set({ jobId: job.id })
        .where(inArray(aiUsage.id, usageIds));
    }
    return "added";
  });
