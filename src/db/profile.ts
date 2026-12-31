import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { type CvEntry, findSaved } from "../lib/match-cv.ts";
import type { ProfileKind } from "../lib/profile.ts";
import { languagesIn } from "../lib/read-cv.ts";
import { compact, skillName } from "../worker/read-text.ts";
import { db } from "./index.ts";
import { jobs, profileItems, users } from "./schema.ts";

export type ProfileItem = typeof profileItems.$inferSelect;
type ItemValues = Omit<typeof profileItems.$inferInsert, "id" | "userId">;

const MAX_ITEMS = 100;

const isShownTo = (userId: string) =>
  and(eq(profileItems.userId, userId), isNull(profileItems.deletedAt));

const isItemOf = (userId: string, kind: ProfileKind) =>
  and(eq(profileItems.userId, userId), eq(profileItems.kind, kind));

export const listProfileItems = (userId: string) =>
  db
    .select()
    .from(profileItems)
    .where(isShownTo(userId))
    // Yang masih berjalan dan yang terbaru di atas, yang tanpa bulan di bawah
    .orderBy(
      desc(profileItems.isCurrent),
      sql`coalesce(${profileItems.startMonth}, ${profileItems.endMonth}) desc nulls last`,
      asc(profileItems.id),
    );

const hasRoom = async (userId: string, kind: ProfileKind) =>
  (await db.$count(
    profileItems,
    and(isShownTo(userId), eq(profileItems.kind, kind)),
  )) < MAX_ITEMS;

type Database = Pick<typeof db, "insert" | "update">;

async function writeUniqueItem(
  database: Database,
  userId: string,
  kind: "summary" | "skill",
  title: string,
) {
  const { rowCount } = await database
    .insert(profileItems)
    .values({ userId, kind, title })
    .onConflictDoNothing();
  if (rowCount) return;
  await database
    .update(profileItems)
    .set({ title, deletedAt: null })
    .where(
      and(
        isItemOf(userId, kind),
        kind === "summary"
          ? undefined
          : sql`lower(${profileItems.title}) = lower(${title})`,
      ),
    );
}

// Ringkasan hanya satu, dan keahlian yang sama tidak ditulis dua kali
export async function saveUniqueItem(
  userId: string,
  kind: "summary" | "skill",
  title: string,
) {
  if (!(await hasRoom(userId, kind))) return false;
  await writeUniqueItem(db, userId, kind, title);
  return true;
}

export async function saveItem(
  userId: string,
  id: number | undefined,
  values: ItemValues,
) {
  if (!id) {
    if (!(await hasRoom(userId, values.kind))) return false;
    await db.insert(profileItems).values({ userId, ...values });
    return true;
  }
  const { rowCount } = await db
    .update(profileItems)
    .set(values)
    .where(
      and(
        isItemOf(userId, values.kind),
        eq(profileItems.id, id),
        isNull(profileItems.deletedAt),
      ),
    );
  return rowCount === 1;
}

export async function saveLanguages(
  userId: string,
  languages: { id?: number; title: string; subtitle: string }[],
  deletedIds: number[],
) {
  // Yang sudah dihapus dari tab lain tidak boleh hidup lagi
  const ids = languages.flatMap(({ id }) => id ?? []);
  const isLanguageShown = and(
    isShownTo(userId),
    eq(profileItems.kind, "language"),
    inArray(profileItems.id, ids),
  );
  if ((await db.$count(profileItems, isLanguageShown)) < ids.length) {
    return false;
  }

  await db.transaction(async (tx) => {
    for (const { id, ...values } of languages) {
      if (id) {
        await tx
          .update(profileItems)
          .set(values)
          .where(and(isItemOf(userId, "language"), eq(profileItems.id, id)));
      } else {
        await tx
          .insert(profileItems)
          .values({ userId, kind: "language", ...values });
      }
    }
    await tx
      .update(profileItems)
      .set({ deletedAt: new Date() })
      .where(
        and(isItemOf(userId, "language"), inArray(profileItems.id, deletedIds)),
      );
  });
  return true;
}

export async function addFromCv(
  userId: string,
  skills: string[],
  items: (ItemValues & CvEntry)[],
) {
  return db.transaction(async (tx) => {
    // Dua kiriman bersamaan bergantian, supaya yang sama tidak ditambahkan dua kali
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    const saved = await tx.select().from(profileItems).where(isShownTo(userId));
    const written = [
      ...skills.flatMap<ItemValues & CvEntry>(
        (title) =>
          languagesIn(title)?.map(({ kind, title, subtitle }) => ({
            kind,
            title,
            subtitle,
          })) ?? { kind: "skill", title },
      ),
      ...items,
    ];
    const skipped = findSaved(saved, written);
    const added = written.filter((item) => !skipped.has(item));

    const counts = Map.groupBy([...saved, ...added], ({ kind }) => kind);
    if ([...counts.values()].some(({ length }) => length > MAX_ITEMS)) {
      return false;
    }
    for (const { writtenPeriod, ...item } of added) {
      if (item.kind === "skill" || item.kind === "summary") {
        await writeUniqueItem(tx, userId, item.kind, item.title);
      } else {
        await tx.insert(profileItems).values({ ...item, userId });
      }
    }
    // Keahlian yang sama tidak kehilangan apa pun, jadi tidak perlu diberitahukan
    return [...skipped].filter(({ kind }) => kind !== "skill");
  });
}

export async function setItemsDeleted(
  userId: string,
  ids: number[],
  isDeleted: boolean,
) {
  const { rowCount } = await db
    .update(profileItems)
    .set({ deletedAt: isDeleted ? new Date() : null })
    .where(and(eq(profileItems.userId, userId), inArray(profileItems.id, ids)));
  return rowCount === ids.length;
}

export async function listSkillSuggestions() {
  const rows = await db
    .selectDistinct({ skill: sql<string>`unnest(${jobs.skills})` })
    .from(jobs)
    .where(eq(jobs.status, "published"))
    .orderBy(sql`1`);
  return rows.flatMap(({ skill }) => (languagesIn(skill) ? [] : skill));
}

const skillKey = (skill: string) => compact(skillName(skill));

// Hasilnya memakai ejaan di lowongan, atau undefined kalau keahliannya belum diisi
export async function listOwnedSkills(userId: string) {
  const [owned, inJobs] = await Promise.all([
    db
      .select({ title: profileItems.title })
      .from(profileItems)
      .where(and(isShownTo(userId), eq(profileItems.kind, "skill"))),
    listSkillSuggestions(),
  ]);
  if (owned.length === 0) return;
  const keys = new Set(owned.map(({ title }) => skillKey(title)));
  return inJobs.filter((skill) => keys.has(skillKey(skill)));
}
