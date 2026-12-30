import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { type JobQuery, jobQueryParams } from "../lib/job-query.ts";
import { db } from "./index.ts";
import { alerts, emailLog, users } from "./schema.ts";

// Jatah kirim dipakai bersama, jadi satu akun tidak boleh menghabiskannya
export const MAX_ALERTS = 5;

const isOwnedBy = (userId: string) =>
  and(eq(alerts.userId, userId), isNull(alerts.deletedAt));

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const addIfRoom = (
  userId: string,
  add: (tx: Transaction) => Promise<{ rowCount: number | null }>,
) =>
  db.transaction(async (tx) => {
    // Tanpa kunci ini, permintaan yang datang bersamaan sama-sama mengira masih ada tempat
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("no key update");
    if ((await tx.$count(alerts, isOwnedBy(userId))) >= MAX_ALERTS)
      return false;
    return (await add(tx)).rowCount === 1;
  });

export function createAlert(userId: string, name: string, query: JobQuery) {
  const filters = jobQueryParams(query) as typeof alerts.$inferInsert.filters;
  return addIfRoom(userId, (tx) =>
    tx.insert(alerts).values({ userId, name, filters }),
  );
}

export const listAlerts = (userId: string) =>
  db
    .select()
    .from(alerts)
    .where(isOwnedBy(userId))
    .orderBy(desc(alerts.createdAt));

export type Alert = typeof alerts.$inferSelect;

const isAlertOf = (userId: string, id: string) =>
  and(eq(alerts.id, id), eq(alerts.userId, userId));

export const switchAlert = (userId: string, id: string, active: boolean) =>
  db.update(alerts).set({ active }).where(isAlertOf(userId, id));

export const deleteAlert = (userId: string, id: string) =>
  db.update(alerts).set({ deletedAt: new Date() }).where(isAlertOf(userId, id));

export const restoreAlert = (userId: string, id: string) =>
  addIfRoom(userId, (tx) =>
    tx
      .update(alerts)
      .set({ deletedAt: null })
      .where(and(isAlertOf(userId, id), isNotNull(alerts.deletedAt))),
  );

// Tanpa pemilik, untuk tautan berhenti di email
export async function getActiveAlertName(id: string) {
  const [alert] = await db
    .select({ name: alerts.name })
    .from(alerts)
    .where(
      and(eq(alerts.id, id), eq(alerts.active, true), isNull(alerts.deletedAt)),
    );
  return alert?.name;
}

export const stopAlert = (id: string) =>
  db.update(alerts).set({ active: false }).where(eq(alerts.id, id));

const today = sql`(now() at time zone 'Asia/Jakarta')::date`;

// Yang paling lama menunggu didahulukan, supaya yang kemarin tidak kebagian jatah dikirim hari ini
export const listDueAlerts = () =>
  db
    .select({
      id: alerts.id,
      userId: alerts.userId,
      name: alerts.name,
      filters: alerts.filters,
      createdAt: alerts.createdAt,
      lastSentAt: alerts.lastSentAt,
      userName: users.name,
      email: users.email,
    })
    .from(alerts)
    .innerJoin(users, eq(users.id, alerts.userId))
    .where(
      and(
        eq(alerts.active, true),
        isNull(alerts.deletedAt),
        or(
          isNull(alerts.lastSentAt),
          sql`(${alerts.lastSentAt} at time zone 'Asia/Jakarta')::date < ${today}`,
        ),
      ),
    )
    .orderBy(asc(sql`coalesce(${alerts.lastSentAt}, ${alerts.createdAt})`));

export type DueAlert = Awaited<ReturnType<typeof listDueAlerts>>[number];

// Jatah Resend mulai lagi tengah malam UTC, bukan tengah malam WIB
export async function countAlertEmailsToday() {
  const [{ total }] = await db
    .select({ total: count() })
    .from(emailLog)
    .where(
      and(
        eq(emailLog.kind, "alert"),
        eq(emailLog.status, "sent"),
        gte(emailLog.sentAt, sql`date_trunc('day', now(), 'UTC')`),
      ),
    );
  return total;
}

// Dicatat sebelum dikirim, supaya worker yang mati di tengah tidak mengirim dua kali
export const claimAlert = ({ id, userId, lastSentAt }: DueAlert, now: Date) =>
  db.transaction(async (tx) => {
    const claimed = await tx
      .update(alerts)
      .set({ lastSentAt: now })
      .where(
        and(
          eq(alerts.id, id),
          eq(alerts.active, true),
          isNull(alerts.deletedAt),
          lastSentAt
            ? eq(alerts.lastSentAt, lastSentAt)
            : isNull(alerts.lastSentAt),
        ),
      )
      .returning({ id: alerts.id });
    if (claimed.length === 0) return null;

    const [log] = await tx
      .insert(emailLog)
      .values({ kind: "alert", userId })
      .returning({ id: emailLog.id });
    return log.id;
  });

export const releaseAlert = ({ id, lastSentAt }: DueAlert, logId: number) =>
  db.transaction(async (tx) => {
    await tx.update(alerts).set({ lastSentAt }).where(eq(alerts.id, id));
    await tx
      .update(emailLog)
      .set({ status: "failed" })
      .where(eq(emailLog.id, logId));
  });
