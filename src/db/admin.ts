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
  type SQL,
  sql,
} from "drizzle-orm";
import {
  isOnCompanySite,
  isOnLinkedIn,
  jobBoardOf,
  sourceNameOf,
} from "@/lib/job-input";
import { checkRules, mentionsFee } from "@/lib/job-rules";
import { dateInWib } from "@/lib/wib";
import { freeSlug, isUsedByOther, type Transaction } from "./free-slug.ts";
import { db } from "./index.ts";
import { sameTitle, saveLogo } from "./intake.ts";
import { isCurrent, isOpen } from "./jobs.ts";
import { accounts, companies, jobs, logos, reports, users } from "./schema.ts";

type NewJob = typeof jobs.$inferInsert;

const jobWithCompany = { job: jobs, company: companies };

export const listPendingJobs = () =>
  db
    .select(jobWithCompany)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(eq(jobs.status, "pending"))
    .orderBy(asc(jobs.id));

const isShownOrHidden = inArray(jobs.status, ["published", "hidden"]);
const isEditable = or(eq(jobs.status, "pending"), isShownOrHidden);

export const listShownJobs = () =>
  db
    .select(jobWithCompany)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(isShownOrHidden, isCurrent))
    .orderBy(desc(jobs.publishedAt), desc(jobs.id));

export async function getEditableJob(id: number) {
  const [found] = await db
    .select(jobWithCompany)
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(jobs.id, id), isEditable));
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

async function lockJob(
  tx: Transaction,
  id: number,
  condition: SQL | undefined,
) {
  const [job] = await tx
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, id), condition))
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
  | "applicants"
  | "durationMinMonths"
  | "durationMaxMonths"
  | "payMin"
  | "payMax"
  | "payCurrency"
  | "description"
  | "sourceLanguage"
  | "skills"
  | "closesAt"
  | "applyVia"
  | "applyEmail"
  | "applySubject"
> & {
  sourceUrl: string;
  companyName: string;
  publishedOn: string;
  formUrl: string | null;
  isFree: boolean;
  isApproved: boolean;
};

export const saveJob = (
  id: number | null,
  { companyName, publishedOn, formUrl, isFree, isApproved, ...input }: JobInput,
) =>
  db.transaction(async (tx) => {
    const saved =
      id === null
        ? null
        : await lockJob(
            tx,
            id,
            isApproved ? isShownOrHidden : eq(jobs.status, "pending"),
          );
    if (saved === undefined) return { problem: "processed" } as const;
    const wasApproved = saved !== null && isApproved;

    // Beberapa lowongan bisa berasal dari satu halaman yang sama
    const [duplicate] =
      saved?.sourceUrl === input.sourceUrl
        ? []
        : await tx
            .select({ status: jobs.status })
            .from(jobs)
            .where(and(eq(jobs.sourceUrl, input.sourceUrl), isUsedByOther(id)))
            .limit(1);
    if (duplicate) return { problem: "duplicate", ...duplicate } as const;

    const now = new Date();
    // Yang sudah disetujui tidak lewat Antrean lagi, jadi aturannya diperiksa di sini
    if (wasApproved) {
      const edited = { ...saved, ...input };
      const broken = findBroken(edited, now);
      if (broken) return { problem: "broken", rule: broken } as const;
      if (mentionsFee(edited) && !isFree) {
        return { problem: "unconfirmedFree" } as const;
      }
      if (
        isOnLinkedIn(input.sourceUrl) &&
        input.sourceUrl !== saved.sourceUrl
      ) {
        return { problem: "unconfirmedPaid" } as const;
      }
    }

    const company = await findOrAddCompany(tx, companyName);
    if (wasApproved) {
      await watchCompany(tx, company.id);
    } else if (isOnCompanySite(input)) {
      await tx
        .update(companies)
        .set({ lastCheckedAt: now })
        .where(eq(companies.id, company.id));
    }

    const shownDate = saved?.postedAt ?? saved?.publishedAt;
    const postedAt =
      shownDate && dateInWib(shownDate) === publishedOn
        ? saved?.postedAt
        : publishedOn === dateInWib(now)
          ? now
          : new Date(`${publishedOn}T00:00:00+07:00`);
    const values = {
      ...input,
      companyId: company.id,
      // Alamat yang sudah dibagikan tidak boleh berubah
      slug: wasApproved
        ? saved.slug
        : await freeSlug(tx, id, `${input.title} ${company.name}`),
      sourceName: sourceNameOf(input.sourceUrl, input.applyVia, company.name),
      applyUrl: formUrl ?? input.sourceUrl,
      payPeriod: saved?.payPeriod ?? ("month" as const),
      // Terjemahan boleh diperbaiki tanpa mengubah bahasa aslinya
      sourceLanguage: saved?.descriptionOriginal
        ? saved.sourceLanguage
        : input.sourceLanguage,
      postedAt,
      lastCheckedAt: wasApproved ? saved.lastCheckedAt : now,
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

const findBroken = (job: Parameters<typeof checkRules>[0], now: Date) =>
  checkRules(job, now).find(({ status }) => status === "broken");

const watchCompany = (tx: Transaction, id: number) =>
  tx
    .update(companies)
    .set({ status: "watched" })
    .where(and(eq(companies.id, id), eq(companies.status, "new")));

export async function setJobShown(id: number, isShown: boolean) {
  const changed = await db
    .update(jobs)
    .set({ status: isShown ? "published" : "hidden" })
    .where(
      and(eq(jobs.id, id), eq(jobs.status, isShown ? "hidden" : "published")),
    )
    .returning({ id: jobs.id });
  return changed.length > 0;
}

export type JobChoices = Pick<
  NewJob,
  "roleGroups" | "workMode" | "applicants"
> &
  Partial<Pick<NewJob, "applyVia" | "applyEmail" | "applySubject">> & {
    formUrl?: string | null;
  };

async function saveChoices(
  tx: Transaction,
  id: number,
  { formUrl, ...choices }: JobChoices,
) {
  const saved = await lockJob(tx, id, eq(jobs.status, "pending"));
  if (!saved) return undefined;
  const chosen = choices.applyVia ?? saved.applyVia;
  const applyVia =
    chosen === "company" && jobBoardOf(saved.sourceUrl) ? "job_board" : chosen;
  const [company] = await tx
    .select()
    .from(companies)
    .where(eq(companies.id, saved.companyId));
  const [job] = await tx
    .update(jobs)
    .set({
      ...choices,
      applyVia,
      // Tidak ada kalau tempat melamarnya belum lengkap, jadi yang tersimpan dibiarkan
      ...(formUrl !== undefined && { applyUrl: formUrl ?? saved.sourceUrl }),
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

    const now = new Date();
    const broken = findBroken(job, now);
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
        publishedAt: now,
        lastCheckedAt: now,
        missingSince: null,
        ...(isOnLinkedIn(job.sourceUrl) && { verifiedByAdminAt: now }),
      })
      .where(eq(jobs.id, id));
    if (job.applyVia !== "job_board") await removeLinkedInTwins(tx, job);
    await watchCompany(tx, job.companyId);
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
  logo: Buffer | null;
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
        .where(and(eq(jobs.companyId, id), eq(jobs.sourceName, saved.name)));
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

export async function getLogo(path: string) {
  const [logo] = await db.select().from(logos).where(eq(logos.path, path));
  return logo?.content;
}

// Akun yang dibuat lewat email bisa disambungkan ke Google belakangan
const signedUpWithGoogle = exists(
  db
    .select()
    .from(accounts)
    .where(
      and(
        eq(accounts.userId, users.id),
        eq(accounts.providerId, "google"),
        sql`${accounts.createdAt} < ${users.createdAt} + interval '1 minute'`,
      ),
    ),
);

export const countSignups = () =>
  db
    .select({
      day: sql<string>`(${users.createdAt} at time zone 'Asia/Jakarta')::date::text`,
      google: sql<number>`(count(*) filter (where ${signedUpWithGoogle}))::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(users)
    .where(ne(users.role, "admin"))
    .groupBy(sql`1`)
    .orderBy(sql`1 desc`);
