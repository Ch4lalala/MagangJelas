import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { Stage } from "../lib/application-stage.ts";

export const fetchMethod = pgEnum("fetch_method", [
  "greenhouse",
  "lever",
  "ashby",
  "careers_page",
  "manual",
]);
export const manualReason = pgEnum("manual_reason", [
  "forbidden",
  "unreadable",
]);
export const companyStatus = pgEnum("company_status", [
  "new",
  "watched",
  "blocked",
]);
export const roleGroup = pgEnum("role_group", [
  "software_engineer",
  "mobile",
  "game",
  "ai_ml",
  "data",
  "devops_cloud",
  "cyber_security",
  "ui_ux",
  "qa",
  "it_support",
  "product",
]);
export const workMode = pgEnum("work_mode", [
  "wfo",
  "hybrid",
  "wfh_id",
  "wfh_global",
  "unknown",
]);
export const applicant = pgEnum("applicant", ["student", "fresh_graduate"]);
export const payPeriod = pgEnum("pay_period", ["hour", "month", "total"]);
export const language = pgEnum("language", ["id", "en"]);
export const applyVia = pgEnum("apply_via", [
  "company",
  "job_board",
  "email",
  "form",
]);
export const jobStatus = pgEnum("job_status", [
  "pending",
  "published",
  "rejected",
  "hidden",
  "removed",
]);
export const reportReason = pgEnum("report_reason", [
  "asks_money",
  "suspicious",
  "wrong_info",
  "closed",
  "other",
]);
export const reportStatus = pgEnum("report_status", ["new", "done"]);
export const foundVia = pgEnum("found_via", [
  "careers_page",
  "web_search",
  "linkedin",
]);
export const dailyService = pgEnum("daily_service", ["web_search", "linkedin"]);
export const userRole = pgEnum("user_role", ["student", "admin"]);

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const timestamptz = () => timestamp({ withTimezone: true });

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

export const companies = pgTable("companies", {
  id: id(),
  name: text().notNull(),
  logoPath: text(),
  description: text(),
  websiteUrl: text(),
  careersUrl: text(),
  fetchMethod: fetchMethod().notNull().default("manual"),
  manualReason: manualReason(),
  fetchKey: text(),
  failedDays: integer().notNull().default(0),
  lastFailedAt: timestamptz(),
  lastCheckedAt: timestamptz(),
  status: companyStatus().notNull().default("new"),
});

// Disimpan di database supaya ikut cadangan dan tidak hilang saat web dipasang ulang
export const logos = pgTable("logos", {
  path: text().primaryKey(),
  content: bytea().notNull(),
});

export const jobs = pgTable(
  "jobs",
  {
    id: id(),
    slug: text().notNull().unique(),
    companyId: integer()
      .notNull()
      .references(() => companies.id),
    title: text().notNull(),
    roleGroups: roleGroup().array().notNull().default([]),
    city: text(),
    workMode: workMode().notNull().default("unknown"),
    // Kosong berarti tidak tertulis
    applicants: applicant().array().notNull().default([]),
    durationMinMonths: integer(),
    durationMaxMonths: integer(),
    payMin: integer(),
    payMax: integer(),
    payCurrency: text(),
    payPeriod: payPeriod(),
    sourceLanguage: language().notNull(),
    description: text(),
    descriptionOriginal: text(),
    skills: text().array().notNull().default([]),
    sourceName: text().notNull(),
    sourceUrl: text().notNull(),
    sourceJobId: text().notNull(),
    applyUrl: text().notNull(),
    applyVia: applyVia().notNull(),
    applyEmail: text(),
    applySubject: text(),
    status: jobStatus().notNull().default("pending"),
    rejectReason: text(),
    // Tanggal tayang di sumber aslinya. Kosong kalau tidak diketahui
    postedAt: timestamptz(),
    publishedAt: timestamptz(),
    closesAt: date(),
    lastCheckedAt: timestamptz().notNull().defaultNow(),
    verifiedByAdminAt: timestamptz(),
    evidence: jsonb().$type<{
      pay?: string;
      closesAt?: string;
      mentionsFee?: boolean;
      mentionsPay?: boolean;
      isFeeUnclear?: boolean;
    }>(),
    missingSince: timestamptz(),
    // Kosong berarti ditambahkan admin
    foundVia: foundVia(),
    needsOfficialSearch: boolean().notNull().default(false),
  },
  (job) => [
    unique().on(job.sourceName, job.sourceJobId),
    check(
      "jobs_rejected_has_reason",
      sql`${job.status} <> 'rejected' or coalesce(${job.rejectReason}, '') <> ''`,
    ),
    check(
      "jobs_published_has_date",
      sql`${job.status} <> 'published' or ${job.publishedAt} is not null`,
    ),
    check(
      "jobs_email_has_destination",
      // Nilai enum baru belum boleh dipakai di transaksi yang menambahkannya
      sql`${job.applyVia}::text <> 'email' or (${job.applyEmail} is not null and ${job.applySubject} is not null)`,
    ),
    check(
      "jobs_pay_has_unit",
      sql`coalesce(${job.payMin}, ${job.payMax}) is null or (${job.payCurrency} is not null and ${job.payPeriod} is not null)`,
    ),
  ],
);

export const reports = pgTable("reports", {
  id: id(),
  jobId: integer()
    .notNull()
    .references(() => jobs.id),
  reason: reportReason().notNull(),
  note: text(),
  status: reportStatus().notNull().default("new"),
  createdAt: timestamptz().notNull().defaultNow(),
  resolvedAt: timestamptz(),
});

export const aiUsage = pgTable("ai_usage", {
  id: id(),
  jobId: integer().references(() => jobs.id),
  inputTokens: integer().notNull(),
  outputTokens: integer().notNull(),
  costUsd: numeric().notNull(),
  // Pengisian awal punya batas biaya sendiri
  isInitialFill: boolean().notNull().default(false),
  createdAt: timestamptz().notNull().defaultNow(),
});

export const skippedPostings = pgTable("skipped_postings", {
  // Alamat halamannya, atau LinkedIn: diikuti nomor lowongannya
  source: text().primaryKey(),
  reason: text().notNull(),
  createdAt: timestamptz().notNull().defaultNow(),
});

export const dailyUsage = pgTable(
  "daily_usage",
  {
    day: date().notNull(),
    service: dailyService().notNull(),
    count: integer().notNull(),
  },
  (usage) => [primaryKey({ columns: [usage.day, usage.service] })],
);

// Bentuk empat tabel berikut mengikuti Better Auth
export const users = pgTable("users", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  role: userRole().notNull().default("student"),
  createdAt: timestamptz().notNull().defaultNow(),
  updatedAt: timestamptz().notNull().defaultNow(),
});

const userId = () =>
  text()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const sessions = pgTable(
  "sessions",
  {
    id: text().primaryKey(),
    token: text().notNull().unique(),
    userId: userId(),
    expiresAt: timestamptz().notNull(),
    ipAddress: text(),
    userAgent: text(),
    createdAt: timestamptz().notNull().defaultNow(),
    updatedAt: timestamptz().notNull().defaultNow(),
  },
  (session) => [index().on(session.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: userId(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamptz(),
    refreshTokenExpiresAt: timestamptz(),
    scope: text(),
    password: text(),
    createdAt: timestamptz().notNull().defaultNow(),
    updatedAt: timestamptz().notNull().defaultNow(),
  },
  (account) => [index().on(account.userId)],
);

export const savedJobs = pgTable(
  "saved_jobs",
  {
    userId: userId(),
    jobId: integer()
      .notNull()
      .references(() => jobs.id),
    createdAt: timestamptz().notNull().defaultNow(),
    deletedAt: timestamptz(),
  },
  (saved) => [primaryKey({ columns: [saved.userId, saved.jobId] })],
);

export const alerts = pgTable(
  "alerts",
  {
    // Ikut di tautan berhenti yang jalan tanpa login, jadi tidak boleh bisa ditebak
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    name: text().notNull(),
    filters: jsonb().$type<Record<string, string | string[]>>().notNull(),
    active: boolean().notNull().default(true),
    createdAt: timestamptz().notNull().defaultNow(),
    lastSentAt: timestamptz(),
    deletedAt: timestamptz(),
  },
  (alert) => [index().on(alert.userId)],
);

export const applicationStatus = pgEnum("application_status", [
  "applied",
  "interview",
  "offer",
  "rejected",
]);
export const interviewStep = pgEnum("interview_step", [
  "online_test",
  "interview_1",
  "interview_2",
  "interview_3",
  "interview_4",
  "interview_5",
]);

export const applications = pgTable(
  "applications",
  {
    id: id(),
    userId: userId(),
    jobId: integer()
      .notNull()
      .references(() => jobs.id),
    // Supaya lamarannya tetap bisa dibaca setelah lowongannya hilang
    jobSnapshot: jsonb().notNull(),
    status: applicationStatus().notNull().default("applied"),
    interviewStep: interviewStep(),
    note: text(),
    appliedAt: timestamptz().notNull().defaultNow(),
    deletedAt: timestamptz(),
  },
  (application) => [unique().on(application.userId, application.jobId)],
);

export const activityKind = pgEnum("activity_kind", [
  "saved",
  "applied",
  "status_changed",
]);

export const activityEvents = pgTable(
  "activity_events",
  {
    id: id(),
    userId: userId(),
    jobId: integer()
      .notNull()
      .references(() => jobs.id),
    kind: activityKind().notNull(),
    // Tahap interview ikut dicatat, misalnya dari "applied" ke "interview_1"
    fromStatus: text().$type<Stage>(),
    toStatus: text().$type<Stage>(),
    createdAt: timestamptz().notNull().defaultNow(),
  },
  (event) => [index().on(event.userId, event.jobId)],
);

export const profileKind = pgEnum("profile_kind", [
  "skill",
  "summary",
  "education",
  "experience",
  "project",
  "organization",
  "language",
  "custom",
]);

export const profileItems = pgTable(
  "profile_items",
  {
    id: id(),
    userId: userId(),
    kind: profileKind().notNull(),
    // Nama bagian buatan sendiri, misalnya Sertifikat
    section: text(),
    title: text().notNull(),
    subtitle: text(),
    location: text(),
    url: text(),
    gpa: text(),
    startMonth: date(),
    endMonth: date(),
    isCurrent: boolean().notNull().default(false),
    bullets: text().array().notNull().default([]),
    deletedAt: timestamptz(),
  },
  (item) => [
    index().on(item.userId),
    uniqueIndex("profile_items_choice_unique")
      .on(item.userId, item.kind, sql`lower(${item.title})`)
      .where(sql`${item.kind} = 'skill'`),
    uniqueIndex("profile_items_summary_unique")
      .on(item.userId)
      .where(sql`${item.kind} = 'summary'`),
  ],
);

export const emailKind = pgEnum("email_kind", ["login", "alert"]);
export const emailStatus = pgEnum("email_status", ["sent", "failed"]);

export const emailLog = pgTable(
  "email_log",
  {
    id: id(),
    kind: emailKind().notNull(),
    // Kosong untuk tautan masuk pertama, karena akunnya baru dibuat saat tautannya dibuka
    userId: text().references(() => users.id, { onDelete: "cascade" }),
    sentAt: timestamptz().notNull().defaultNow(),
    status: emailStatus().notNull().default("sent"),
  },
  (email) => [index().on(email.userId), index().on(email.sentAt)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamptz().notNull(),
    createdAt: timestamptz().notNull().defaultNow(),
    updatedAt: timestamptz().notNull().defaultNow(),
  },
  (verification) => [index().on(verification.identifier)],
);

export const loginAttempts = pgTable("login_attempts", {
  networkHash: text().primaryKey(),
  count: integer().notNull().default(1),
  startedAt: timestamptz().notNull().defaultNow(),
});
