import { and, eq, isNull } from "drizzle-orm";
import { db } from "./index.ts";
import { getPublishedJob } from "./jobs.ts";
import { isSavedBy } from "./saved-jobs.ts";
import { applications, savedJobs } from "./schema.ts";

const isAppliedBy = (userId: string) =>
  and(eq(applications.userId, userId), isNull(applications.deletedAt));

export async function getApplication(userId: string, jobId: number) {
  const [application] = await db
    .select({ appliedAt: applications.appliedAt })
    .from(applications)
    .where(and(isAppliedBy(userId), eq(applications.jobId, jobId)));
  return application;
}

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
      .onConflictDoNothing();
    // Pindah dari Tersimpan ke Lamaran saya
    await tx
      .update(savedJobs)
      .set({ deletedAt: new Date() })
      .where(and(isSavedBy(userId), eq(savedJobs.jobId, job.id)));
  });
  return true;
}
