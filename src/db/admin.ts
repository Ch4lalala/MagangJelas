import { createHash } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { isOnLinkedIn, jobBoardOf, sourceNameOf } from "@/lib/job-input";
import { checkRules, mentionsFee } from "@/lib/job-rules";
import { dateInWib } from "@/lib/wib";
import { freeSlug, isUsedByOther, type Transaction } from "./free-slug.ts";
import { db } from "./index.ts";
import { sameTitle } from "./intake.ts";
import { isOpen } from "./jobs.ts";
import { companies, jobs, logos, reports } from "./schema.ts";

type NewJob = typeof jobs.$inferInsert;

const jobWithCompany = { job: jobs, company: companies };

export const listPendingJobs = () =>
  db
    .select(jobWithCompany)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(eq(jobs.status, "pending"))
    .orderBy(asc(jobs.id));

export async function getPendingJob(id: number) {
  const [found] = await db
    .select(jobWithCompany)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(jobs.id, id), eq(jobs.status, "pending")));
  return found;
}

export async function listJobSuggestions() {
  const [knownCompanies, cities, skills] = await Promise.all([
    db
      .select({ name: companies.name, logoPath: companies.logoPath })
      .from(companies)
      // Situs yang ditandai worker tanpa pernah punya lowongan
      .where(or(ne(companies.status, "new"), isNull(companies.manualReason)))
      .orderBy(asc(companies.name)),
    db
      .selectDistinct({ city: jobs.city })
      .from(jobs)
      .where(sql`${jobs.city} is not null`)
      .orderBy(asc(jobs.city)),
    db
      .selectDistinct({ skill: sql<string>`unnest(${jobs.skills})` })
      .from(jobs)
      .orderBy(sql`1`),
  ]);
  return {
    companies: knownCompanies,
    cities: cities.flatMap(({ city }) => city ?? []),
    skills: skills.map(({ skill }) => skill),
  };
}

const hasName = (name: string) =>
  sql`lower(${companies.name}) = lower(${name})`;

async function lockPendingJob(tx: Transaction, id: number) {
  const [job] = await tx
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, id), eq(jobs.status, "pending")))
    .for("update");
  return job;
}

async function findOrAddCompany(tx: Transaction, name: string) {
  const [known] = await tx.select().from(companies).where(hasName(name));
  if (known) return known;
  const [added] = await tx.insert(companies).values({ name }).returning();
  return added;
}

export type JobInput = Pick<
  NewJob,
  | "title"
  | "roleGroups"
  | "city"
  | "workMode"
  | "durationMinMonths"
  | "durationMaxMonths"
  | "payMin"
  | "payMax"
  | "payCurrency"
  | "description"
  | "sourceLanguage"
  | "skills"
  | "closesAt"
> & {
  sourceUrl: string;
  applyVia: "company" | "job_board";
  companyName: string;
  publishedOn: string;
};

export const saveJob = (
  id: number | null,
  { companyName, publishedOn, ...input }: JobInput,
) =>
  db.transaction(async (tx) => {
    const saved = id === null ? null : await lockPendingJob(tx, id);
    if (saved === undefined) return { problem: "processed" } as const;

    const [duplicate] = await tx
      .select({ status: jobs.status })
      .from(jobs)
      .where(and(eq(jobs.sourceUrl, input.sourceUrl), isUsedByOther(id)))
      .limit(1);
    if (duplicate) return { problem: "duplicate", ...duplicate } as const;

    const now = new Date();
    const company = await findOrAddCompany(tx, companyName);
    if (input.applyVia === "company") {
      await tx
        .update(companies)
        .set({ lastCheckedAt: now })
        .where(eq(companies.id, company.id));
    }

    const publishedAt =
      saved?.publishedAt && dateInWib(saved.publishedAt) === publishedOn
        ? saved.publishedAt
        : publishedOn === dateInWib(now)
          ? now
          : new Date(`${publishedOn}T00:00:00+07:00`);
    const values = {
      ...input,
      companyId: company.id,
      slug: await freeSlug(tx, id, `${input.title} ${company.name}`),
      sourceName: sourceNameOf(input.sourceUrl, input.applyVia, company.name),
      applyUrl: input.sourceUrl,
      payPeriod: saved?.payPeriod ?? ("month" as const),
      // Terjemahan boleh diperbaiki tanpa mengubah bahasa aslinya
      sourceLanguage: saved?.descriptionOriginal
        ? saved.sourceLanguage
        : input.sourceLanguage,
      publishedAt,
      lastCheckedAt: now,
    };

    const [{ jobId }] = saved
      ? await tx
          .update(jobs)
          .set(values)
          .where(eq(jobs.id, saved.id))
          .returning({ jobId: jobs.id })
      : await tx
          .insert(jobs)
          .values({ ...values, sourceJobId: input.sourceUrl })
          .returning({ jobId: jobs.id });
    return { jobId };
  });

export type JobChoices = Pick<NewJob, "roleGroups" | "workMode"> & {
  applyVia: "company" | "job_board";
};

async function saveChoices(
  tx: Transaction,
  id: number,
  { applyVia: chosen, ...choices }: JobChoices,
) {
  const saved = await lockPendingJob(tx, id);
  if (!saved) return undefined;
  const applyVia = jobBoardOf(saved.sourceUrl) ? "job_board" : chosen;
  const [company] = await tx
    .select()
    .from(companies)
    .where(eq(companies.id, saved.companyId));
  const [job] = await tx
    .update(jobs)
    .set({
      ...choices,
      applyVia,
      sourceName: sourceNameOf(saved.sourceUrl, applyVia, company.name),
    })
    .where(eq(jobs.id, id))
    .returning();
  return job;
}

export const saveJobChoices = (id: number, choices: JobChoices) =>
  db.transaction((tx) => saveChoices(tx, id, choices));

export const approveJob = (
  id: number,
  choices: JobChoices,
  confirmed: { free: boolean; paid: boolean },
) =>
  db.transaction(async (tx) => {
    const job = await saveChoices(tx, id, choices);
    if (!job) return { problem: "processed" } as const;
    if (job.workMode === "unknown" && !choices.workMode) {
      return { problem: "noWorkMode" } as const;
    }

    const now = new Date();
    const broken = checkRules(job, now).find(
      ({ status }) => status === "broken",
    );
    if (broken) return { problem: "broken", rule: broken } as const;
    if (mentionsFee(job) && !confirmed.free) {
      return { problem: "unconfirmedFree" } as const;
    }
    if (isOnLinkedIn(job.sourceUrl) && !confirmed.paid) {
      return { problem: "unconfirmedPaid" } as const;
    }

    await tx
      .update(jobs)
      .set({
        status: "published",
        publishedAt: job.publishedAt ?? now,
        lastCheckedAt: now,
        missingSince: null,
        ...(isOnLinkedIn(job.sourceUrl) && { verifiedByAdminAt: now }),
      })
      .where(eq(jobs.id, id));
    if (job.applyVia === "company") await removeLinkedInTwins(tx, job);
    await tx
      .update(companies)
      .set({ status: "watched" })
      .where(and(eq(companies.id, job.companyId), eq(companies.status, "new")));
    return null;
  });

export const rejectJob = (
  id: number,
  rejectReason: string,
  isSiteSuspicious: boolean,
) =>
  db.transaction(async (tx) => {
    const [job] = await tx
      .update(jobs)
      .set({ status: "rejected", rejectReason })
      .where(and(eq(jobs.id, id), eq(jobs.status, "pending")))
      .returning();
    if (!job) return false;
    if (!isSiteSuspicious) return true;

    const blocked = await tx
      .update(companies)
      .set({ status: "blocked" })
      .where(and(eq(companies.id, job.companyId), eq(companies.status, "new")))
      .returning({ id: companies.id });
    if (blocked.length > 0) {
      await tx
        .update(jobs)
        .set({ status: "rejected", rejectReason })
        .where(
          and(eq(jobs.companyId, job.companyId), eq(jobs.status, "pending")),
        );
    }
    return true;
  });

const isMissing = and(isOpen, isNotNull(jobs.missingSince));

export const listMissingJobs = () =>
  db
    .select(jobWithCompany)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(isMissing)
    .orderBy(asc(jobs.id));

export async function decideMissingJob(id: number, isStillOpen: boolean) {
  const now = new Date();
  const changed = await db
    .update(jobs)
    .set(
      isStillOpen
        ? { missingSince: null, lastCheckedAt: now, verifiedByAdminAt: now }
        : { closesAt: dateInWib(new Date(now.getTime() - 86_400_000)) },
    )
    .where(and(eq(jobs.id, id), isMissing))
    .returning({ id: jobs.id });
  return changed.length > 0;
}

const removeLinkedInTwins = (tx: Transaction, job: typeof jobs.$inferSelect) =>
  tx
    .update(jobs)
    .set({ status: "removed" })
    .where(
      and(
        eq(jobs.companyId, job.companyId),
        eq(jobs.status, "published"),
        eq(jobs.sourceName, "LinkedIn"),
        ne(jobs.id, job.id),
        sameTitle(job.title),
        job.city ? or(isNull(jobs.city), eq(jobs.city, job.city)) : undefined,
      ),
    );

const stillReported = and(
  inArray(jobs.status, ["published", "hidden"]),
  exists(
    db
      .select()
      .from(reports)
      .where(and(eq(reports.jobId, jobs.id), eq(reports.status, "new"))),
  ),
);

export async function listReportedJobs() {
  const rows = await db
    .select({ ...jobWithCompany, report: reports })
    .from(reports)
    .innerJoin(jobs, eq(jobs.id, reports.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(reports.status, "new"), stillReported))
    .orderBy(desc(reports.createdAt), desc(reports.id));

  return [...Map.groupBy(rows, ({ job }) => job.id).values()].map((group) => ({
    job: group[0].job,
    company: group[0].company,
    reports: group.map(({ report }) => report),
  }));
}

export const decideReports = (
  id: number,
  decision: "hide" | "remove" | "dismiss",
  lastSeenReportId = 0,
) =>
  db.transaction(async (tx) => {
    const status = {
      hide: "hidden",
      remove: "removed",
      dismiss: "published",
    } as const;
    const changed = await tx
      .update(jobs)
      .set({ status: status[decision] })
      .where(and(eq(jobs.id, id), stillReported))
      .returning({ id: jobs.id });
    if (changed.length === 0) return false;

    // Yang disembunyikan tetap di daftar laporan sampai dihapus atau ditampilkan lagi
    if (decision !== "hide") {
      await tx
        .update(reports)
        .set({ status: "done", resolvedAt: new Date() })
        .where(
          and(
            eq(reports.jobId, id),
            eq(reports.status, "new"),
            // Laporan yang masuk setelah halamannya dibuka belum terbaca admin
            decision === "dismiss"
              ? lte(reports.id, lastSeenReportId)
              : undefined,
          ),
        );
    }
    return true;
  });

export const listWatchedCompanies = () =>
  db
    .select({
      company: companies,
      openJobs: sql`count(*) filter (where ${isOpen})`.mapWith(Number),
      pendingJobs:
        sql`count(*) filter (where ${jobs.status} = 'pending')`.mapWith(Number),
    })
    .from(companies)
    .leftJoin(jobs, eq(jobs.companyId, companies.id))
    .where(eq(companies.status, "watched"))
    .groupBy(companies.id)
    .orderBy(asc(companies.name));

export async function getCompany(id: number) {
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.id, id));
  return company;
}

export type CompanyInput = Pick<
  typeof companies.$inferInsert,
  "description" | "websiteUrl" | "careersUrl"
> & {
  name: string;
  logo: { content: Buffer; extension: string } | null;
  isChecked: boolean;
};

export const saveCompany = (
  id: number | null,
  { logo, isChecked, ...input }: CompanyInput,
) =>
  db.transaction(async (tx) => {
    const [namesake] = await tx
      .select({ id: companies.id })
      .from(companies)
      .where(
        and(
          hasName(input.name),
          id === null ? undefined : ne(companies.id, id),
        ),
      );
    if (namesake) return "duplicate";

    const values = {
      ...input,
      ...(isChecked && { lastCheckedAt: new Date() }),
      ...(logo && { logoPath: await saveLogo(tx, logo) }),
    };
    if (id === null) {
      await tx.insert(companies).values({ ...values, status: "watched" });
      return null;
    }

    const [saved] = await tx
      .select()
      .from(companies)
      .where(eq(companies.id, id))
      .for("update");
    await tx
      .update(companies)
      .set({
        ...values,
        // Alamat baru dicoba lagi oleh worker
        ...(saved.careersUrl !== input.careersUrl && {
          fetchMethod: "manual",
          manualReason: null,
          failedDays: 0,
        }),
      })
      .where(eq(companies.id, id));
    if (saved.name !== input.name) {
      await tx
        .update(jobs)
        .set({ sourceName: input.name })
        .where(and(eq(jobs.companyId, id), eq(jobs.applyVia, "company")));
    }
    if (values.logoPath && saved.logoPath !== values.logoPath) {
      await tx
        .delete(logos)
        .where(
          sql`${logos.path} = ${saved.logoPath} and not exists (select 1 from ${companies} where ${companies.logoPath} = ${logos.path})`,
        );
    }
    return null;
  });

async function saveLogo(
  tx: Transaction,
  { content, extension }: { content: Buffer; extension: string },
) {
  const hash = createHash("sha256").update(content).digest("hex").slice(0, 32);
  const path = `/logo/${hash}.${extension}`;
  await tx.insert(logos).values({ path, content }).onConflictDoNothing();
  return path;
}

export async function getLogo(path: string) {
  const [logo] = await db.select().from(logos).where(eq(logos.path, path));
  return logo?.content;
}
