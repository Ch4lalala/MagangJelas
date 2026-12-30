import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Contact, ProfileKind } from "../lib/profile.ts";
import { db } from "./index.ts";
import { jobs, profileItems, profiles } from "./schema.ts";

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
    // Di CV, yang masih berjalan dan yang terbaru di atas
    .orderBy(
      desc(profileItems.isCurrent),
      desc(profileItems.startMonth),
      asc(profileItems.id),
    );

export async function getContact(userId: string) {
  const [profile] = await db
    .select({ contact: profiles.contact })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  return profile?.contact;
}

export async function saveContact(userId: string, contact: Contact) {
  await db
    .insert(profiles)
    .values({ userId, contact })
    .onConflictDoUpdate({ target: profiles.userId, set: { contact } });
  return true;
}

const hasRoom = async (userId: string, kind: ProfileKind) =>
  (await db.$count(
    profileItems,
    and(isShownTo(userId), eq(profileItems.kind, kind)),
  )) < MAX_ITEMS;

// Ringkasan hanya satu, dan posisi serta keahlian yang sama tidak ditulis dua kali
export async function saveUniqueItem(
  userId: string,
  kind: "summary" | "target_role" | "skill",
  title: string,
) {
  if (!(await hasRoom(userId, kind))) return false;
  const { rowCount } = await db
    .insert(profileItems)
    .values({ userId, kind, title })
    .onConflictDoNothing();
  if (rowCount) return true;
  await db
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
  return rows.map(({ skill }) => skill);
}
