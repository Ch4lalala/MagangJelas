import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { ProfileKind } from "../lib/profile.ts";
import { languagesIn } from "../lib/read-cv.ts";
import { skillName } from "../worker/read-text.ts";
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

type CvItem = Pick<ItemValues, "kind" | "title"> &
  Partial<Pick<ItemValues, "section" | "subtitle" | "startMonth">>;

// Asisten di tempat yang sama pada semester lain tetap pengalaman yang berbeda.
// Bahasa yang sama tidak ditulis dua kali, walaupun kemampuannya berbeda
const cvKey = ({ kind, section, title, subtitle, startMonth }: CvItem) =>
  JSON.stringify([
    kind,
    (kind === "skill" ? skillName(title) : title).toLowerCase(),
    ...(kind === "language"
      ? []
      : [section?.toLowerCase() ?? "", subtitle?.toLowerCase() ?? ""]),
    kind === "education" ? "" : (startMonth ?? ""),
  ]);

export async function addFromCv(
  userId: string,
  skills: string[],
  items: (ItemValues & CvItem)[],
) {
  return db.transaction(async (tx) => {
    // Dua kiriman bersamaan bergantian, supaya yang sama tidak ditambahkan dua kali
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    const saved = await tx.select().from(profileItems).where(isShownTo(userId));
    // CV yang tidak menulis bulannya tidak menggandakan isi yang bulannya sudah dilengkapi
    const savedKeys = new Set(
      saved.flatMap((item) => [
        cvKey(item),
        cvKey({ ...item, startMonth: null }),
      ]),
    );
    const isNew = (item: CvItem) => {
      // Ringkasan hanya satu, dan yang sudah ada tidak ditimpa
      const key = item.kind === "summary" ? "summary" : cvKey(item);
      if (savedKeys.has(key)) return false;
      savedKeys.add(key);
      return true;
    };
    if (saved.some(({ kind }) => kind === "summary")) savedKeys.add("summary");
    const added = [
      ...skills.flatMap<ItemValues>(
        (title) =>
          languagesIn(title)?.map(({ kind, title, subtitle }) => ({
            kind,
            title,
            subtitle,
          })) ?? { kind: "skill", title },
      ),
      ...items,
    ].filter(isNew);

    const counts = Map.groupBy([...saved, ...added], ({ kind }) => kind);
    if ([...counts.values()].some(({ length }) => length > MAX_ITEMS)) {
      return false;
    }
    for (const item of added) {
      if (item.kind === "skill" || item.kind === "summary") {
        await writeUniqueItem(tx, userId, item.kind, item.title);
      } else {
        await tx.insert(profileItems).values({ ...item, userId });
      }
    }
    return true;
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
