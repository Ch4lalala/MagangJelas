import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "./index.ts";
import { cardColumns, getPublishedJob, isOpen } from "./jobs.ts";
import { activityEvents, companies, jobs, savedJobs } from "./schema.ts";

export const isSavedBy = (userId: string) =>
  and(eq(savedJobs.userId, userId), isNull(savedJobs.deletedAt));

// Yang sudah tutup tetap bisa disimpan, supaya hapusannya bisa diurungkan
export async function saveJob(userId: string, slug: string) {
  const job = await getPublishedJob(slug);
  if (!job) return false;

  const item = { userId, jobId: job.id };
  await db.transaction(async (tx) => {
    const { rowCount } = await tx
      .insert(savedJobs)
      .values(item)
      .onConflictDoNothing();
    if (rowCount) {
      await tx.insert(activityEvents).values({ ...item, kind: "saved" });
      return;
    }
    // Mengurungkan hapus bukan aktivitas baru
    await tx
      .update(savedJobs)
      .set({ deletedAt: null })
      .where(
        and(eq(savedJobs.userId, userId), eq(savedJobs.jobId, item.jobId)),
      );
  });
  return true;
}

export const deleteSavedJob = (userId: string, slug: string) =>
  db
    .update(savedJobs)
    .set({ deletedAt: new Date() })
    .where(
      and(
        isSavedBy(userId),
        inArray(
          savedJobs.jobId,
          db.select({ id: jobs.id }).from(jobs).where(eq(jobs.slug, slug)),
        ),
      ),
    );

export const getSavedJobIds = cache(async (userId: string) => {
  const rows = await db
    .select({ jobId: savedJobs.jobId })
    .from(savedJobs)
    .where(isSavedBy(userId));
  return new Set(rows.map(({ jobId }) => jobId));
});

export const listSavedJobs = (userId: string) =>
  db
    .select({ ...cardColumns, isOpen: sql<boolean>`${isOpen}` })
    .from(savedJobs)
    .innerJoin(jobs, eq(jobs.id, savedJobs.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(isSavedBy(userId), eq(jobs.status, "published")))
    .orderBy(
      // Yang masih buka: paling cepat tutup di atas. Yang sudah tutup: paling baru tutup
      sql`abs(${jobs.closesAt} - current_date)`,
      desc(savedJobs.createdAt),
    );
