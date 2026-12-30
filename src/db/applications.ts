import {
  and,
  asc,
  eq,
  gte,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { type Stage, splitStage, stageOf } from "../lib/application-stage.ts";
import { db } from "./index.ts";
import { getPublishedJob } from "./jobs.ts";
import { isSavedBy } from "./saved-jobs.ts";
import {
  activityEvents,
  applications,
  companies,
  jobs,
  savedJobs,
} from "./schema.ts";

const isAppliedBy = (userId: string) =>
  and(eq(applications.userId, userId), isNull(applications.deletedAt));

const boardColumns = {
  slug: jobs.slug,
  title: jobs.title,
  companyName: companies.name,
  companyLogoPath: companies.logoPath,
  isPublished: sql<boolean>`${jobs.status} = 'published'`,
};

export async function getApplication(userId: string, jobId: number) {
  const [application] = await db
    .select({
      id: applications.id,
      status: applications.status,
      interviewStep: applications.interviewStep,
      appliedAt: applications.appliedAt,
    })
    .from(applications)
    .where(and(isAppliedBy(userId), eq(applications.jobId, jobId)));
  return application;
}

export function listApplications(userId: string) {
  const changedAt = sql`case
    when ${applications.status} = 'applied' then ${applications.appliedAt}
    else (
      select max(${activityEvents.createdAt}) from ${activityEvents}
      where ${activityEvents.userId} = ${applications.userId}
        and ${activityEvents.jobId} = ${applications.jobId}
        and ${activityEvents.kind} = 'status_changed'
    )
  end`.mapWith(applications.appliedAt);

  // Kembali ke Sudah melamar berarti kabar sebelumnya salah dicatat, jadi yang terakhir yang dipakai
  const repliedAt = sql`(
    select max(${activityEvents.createdAt}) from ${activityEvents}
    where ${activityEvents.userId} = ${applications.userId}
      and ${activityEvents.jobId} = ${applications.jobId}
      and ${activityEvents.createdAt} >= ${applications.appliedAt}
      and ${activityEvents.fromStatus} = 'applied'
  )`.mapWith(applications.appliedAt);

  return (
    db
      .select({
        id: applications.id,
        ...boardColumns,
        status: applications.status,
        interviewStep: applications.interviewStep,
        note: applications.note,
        appliedAt: applications.appliedAt,
        changedAt,
        repliedAt,
      })
      .from(applications)
      .innerJoin(jobs, eq(jobs.id, applications.jobId))
      .innerJoin(companies, eq(companies.id, jobs.companyId))
      .where(isAppliedBy(userId))
      // Yang paling lama tanpa kabar paling mendesak
      .orderBy(asc(changedAt), asc(applications.id))
  );
}

// Tanggal melamar ada di lamarannya sendiri, jadi tidak ikut di sini
export const listActivityEvents = (userId: string, since: Date) =>
  db
    .select({
      ...boardColumns,
      kind: activityEvents.kind,
      fromStatus: activityEvents.fromStatus,
      toStatus: activityEvents.toStatus,
      createdAt: activityEvents.createdAt,
    })
    .from(activityEvents)
    .innerJoin(jobs, eq(jobs.id, activityEvents.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .leftJoin(
      applications,
      and(
        isAppliedBy(userId),
        eq(applications.jobId, activityEvents.jobId),
        lte(applications.appliedAt, activityEvents.createdAt),
      ),
    )
    .where(
      and(
        eq(activityEvents.userId, userId),
        gte(activityEvents.createdAt, since),
        // Riwayat status ikut hilang bersama lamaran yang dihapus
        or(eq(activityEvents.kind, "saved"), isNotNull(applications.id)),
      ),
    )
    .orderBy(asc(activityEvents.id));

export const countApplications = (userId: string) =>
  db.$count(applications, isAppliedBy(userId));

// Yang sudah tutup tetap bisa ditandai, karena bisa saja baru tutup setelah dilamar
export async function markApplied(userId: string, slug: string) {
  const job = await getPublishedJob(slug);
  if (!job) return false;

  await db.transaction(async (tx) => {
    await tx
      .insert(applications)
      .values({ userId, jobId: job.id, jobSnapshot: job })
      // Yang sudah dihapus dan ditandai lagi menjadi lamaran baru
      .onConflictDoUpdate({
        target: [applications.userId, applications.jobId],
        set: {
          jobSnapshot: job,
          status: "applied",
          interviewStep: null,
          note: null,
          appliedAt: new Date(),
          deletedAt: null,
        },
        setWhere: isNotNull(applications.deletedAt),
      });
    // Pindah dari Tersimpan ke Lamaran saya
    await tx
      .update(savedJobs)
      .set({ deletedAt: new Date() })
      .where(and(isSavedBy(userId), eq(savedJobs.jobId, job.id)));
  });
  return true;
}

export const moveApplication = (userId: string, id: number, toStatus: Stage) =>
  db.transaction(async (tx) => {
    const [application] = await tx
      .select()
      .from(applications)
      .where(and(isAppliedBy(userId), eq(applications.id, id)))
      .for("update");
    if (!application) return false;

    const fromStatus = stageOf(application);
    if (fromStatus === toStatus) return true;
    await tx
      .update(applications)
      .set(splitStage(toStatus))
      .where(eq(applications.id, id));
    await tx.insert(activityEvents).values({
      userId,
      jobId: application.jobId,
      kind: "status_changed",
      fromStatus,
      toStatus,
    });
    return true;
  });

async function update(
  userId: string,
  id: number,
  values: Partial<typeof applications.$inferInsert>,
  isDeleted: boolean,
) {
  const { rowCount } = await db
    .update(applications)
    .set(values)
    .where(
      and(
        eq(applications.userId, userId),
        eq(applications.id, id),
        (isDeleted ? isNotNull : isNull)(applications.deletedAt),
      ),
    );
  return rowCount === 1;
}

export const writeNote = (userId: string, id: number, note: string | null) =>
  update(userId, id, { note }, false);

export const deleteApplication = (userId: string, id: number) =>
  update(userId, id, { deletedAt: new Date() }, false);

export const restoreApplication = (userId: string, id: number) =>
  update(userId, id, { deletedAt: null }, true);
