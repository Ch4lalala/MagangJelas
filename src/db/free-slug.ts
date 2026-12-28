import { and, eq, ne, or, sql } from "drizzle-orm";
import { slugify } from "../lib/slug.ts";
import type { db } from "./index.ts";
import { jobs } from "./schema.ts";

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const isUsedByOther = (id: number | null) =>
  id === null ? undefined : ne(jobs.id, id);

export async function freeSlug(
  tx: Transaction,
  id: number | null,
  text: string,
) {
  const slug = slugify(text).slice(0, 100).replace(/-$/, "") || "lowongan";
  const taken = await tx
    .select({ slug: jobs.slug })
    .from(jobs)
    .where(
      and(
        or(eq(jobs.slug, slug), sql`${jobs.slug} ~ ${`^${slug}-[0-9]+$`}`),
        isUsedByOther(id),
      ),
    );
  const slugs = new Set(taken.map((job) => job.slug));
  if (!slugs.has(slug)) return slug;
  let number = 2;
  while (slugs.has(`${slug}-${number}`)) number++;
  return `${slug}-${number}`;
}
