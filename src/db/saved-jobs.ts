import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "./index.ts";
import { getPublishedJob } from "./jobs.ts";
import { savedJobs } from "./schema.ts";

export async function saveJob(userId: string, slug: string) {
  const job = await getPublishedJob(slug);
  if (!job?.isOpen) return false;

  await db
    .insert(savedJobs)
    .values({ userId, jobId: job.id })
    .onConflictDoNothing();
  return true;
}

export const getSavedJobIds = cache(async (userId: string) => {
  const rows = await db
    .select({ jobId: savedJobs.jobId })
    .from(savedJobs)
    .where(eq(savedJobs.userId, userId));
  return new Set(rows.map(({ jobId }) => jobId));
});
