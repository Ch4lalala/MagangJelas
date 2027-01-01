import { execFile } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { and, eq, isNull, like, sql } from "drizzle-orm";
import { db } from "../src/db";
import { saveAlert } from "../src/db/alerts";
import {
  listApplications,
  markApplied,
  moveApplication,
} from "../src/db/applications";
import {
  alerts,
  companies,
  emailLog,
  jobs,
  loginAttempts,
  savedJobs,
  users,
  verifications,
} from "../src/db/schema";
import { parseJobQuery } from "../src/lib/job-query";
import { hashSender } from "../src/lib/login-limit";
import { signInAs } from "./sign-in";

const mark = `alert${randomInt(1e9)}`;
const newEmail = () => `${mark}.${randomInt(1e9)}@example.com`;
const signIn = (context: BrowserContext) => signInAs(context, newEmail());

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

let folder: string;
test.beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "alert-"));
});

test.afterAll(() => rm(folder, { recursive: true }));

test.afterEach(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
  await db.delete(jobs).where(like(jobs.slug, `${mark}-%`));
  await db.delete(companies).where(like(companies.name, `${mark} %`));
});

async function insertJob(title: string) {
  const [company] = await db
    .insert(companies)
    .values({ name: `${mark} <b>${randomInt(1e9)}</b>` })
    .returning();
  const url = `https://contoh.example/${randomUUID()}`;
  await db.insert(jobs).values({
    companyId: company.id,
    slug: `${mark}-${randomUUID()}`,
    title: `${title} ${mark}`,
    roleGroups: ["game"],
    workMode: "hybrid",
    city: "Depok",
    payMin: 2_000_000,
    payMax: 2_000_000,
    payCurrency: "IDR",
    payPeriod: "month",
    sourceLanguage: "id",
    sourceName: company.name,
    sourceUrl: url,
    sourceJobId: randomUUID(),
    applyUrl: url,
    applyVia: "company",
    status: "published",
    publishedAt: new Date(),
    lastCheckedAt: new Date(),
  });
}

async function insertAlert(
  userId: string,
  values: Partial<typeof alerts.$inferInsert> = {},
) {
  const [alert] = await db
    .insert(alerts)
    .values({
      userId,
      name: "Game <i>, hybrid",
      filters: { cari: mark, posisi: ["game"] },
      createdAt: new Date(Date.now() - 60_000),
      ...values,
    })
    .returning();
  return alert;
}

const savedAlert = async (id: string) =>
  (await db.select().from(alerts).where(eq(alerts.id, id)))[0];

// Folder kerjanya sendiri, supaya emailnya tidak bercampur dengan milik server
const runWorker = (env: Record<string, string> = {}) =>
  promisify(execFile)(
    process.execPath,
    [resolve("src/worker/index.ts"), "--alert"],
    { cwd: folder, env: { ...process.env, RESEND_API_KEY: "", ...env } },
  );

async function newEmails(run = runWorker) {
  const outbox = join(folder, ".emails");
  const list = () => readdir(outbox).catch((): string[] => []);
  const before = await list();
  await run();
  const added = (await list()).filter((file) => !before.includes(file));
  return Promise.all(
    added
      .filter((file) => file.endsWith(".txt"))
      .map(async (file) => ({
        text: await readFile(join(outbox, file), "utf8"),
        html: await readFile(
          join(outbox, file.replace(".txt", ".html")),
          "utf8",
        ),
      })),
  );
}

const panel = (page: Page) => page.getByRole("dialog", { name: "alert" });

test("tanpa akun kembali ke formulir dengan saringan yang sama", async ({
  page,
  context,
}) => {
  await page.goto("/?posisi=game&kota=Depok&tayang=7&urut=tutup");
  await page.getByRole("link", { name: "Buat alert" }).first().click();
  await expect(
    page.getByRole("dialog", { name: "Masuk untuk membuat alert" }),
  ).toBeVisible();
  const href = await page
    .getByRole("link", { name: "Buat alert" })
    .first()
    .getAttribute("href");

  const userId = await signIn(context);
  await page.goto(href?.replace("/masuk?", "/masuk/selesai?") ?? "");
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toContainText("PosisiGame");
  await expect(panel(page)).toContainText("KotaDepok");
  await expect(panel(page).getByLabel("Nama alert")).toHaveValue("Game, Depok");
  await panel(page).getByLabel("Nama alert").fill("  Game \n di Depok ");
  await panel(page).getByRole("button", { name: "Buat alert" }).click();
  await expect(page.getByText("Alert sudah dibuat")).toBeVisible();
  await page.reload();
  await expect(panel(page)).toBeHidden();

  const [alert] = await db
    .select()
    .from(alerts)
    .where(eq(alerts.userId, userId));
  expect(alert).toMatchObject({
    name: "Game di Depok",
    active: true,
    filters: { posisi: ["game"], kota: ["Depok"], tayang: [] },
  });
});

test("satu akun satu alert, juga saat dua permintaan datang bersamaan", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const userId = await signIn(context);
  const query = parseJobQuery({ cari: mark });
  const results = await Promise.all(
    Array.from({ length: 20 }, () => saveAlert(userId, "Bersamaan", query)),
  );
  expect(results.filter((result) => result === "created")).toHaveLength(1);

  // Yang dimatikan tetap dihitung, yang dihapus tidak
  await db
    .update(alerts)
    .set({ active: false })
    .where(eq(alerts.userId, userId));
  expect(await saveAlert(userId, "Kedua", query)).toBe("full");
  await db
    .update(alerts)
    .set({ deletedAt: new Date() })
    .where(eq(alerts.userId, userId));

  const page = await context.newPage();
  await page.goto("/?posisi=game&alert=buat");
  const secondTab = await context.newPage();
  await secondTab.goto("/?posisi=data&alert=buat");
  await panel(page).getByRole("button", { name: "Buat alert" }).click();
  await expect(page.getByText("Alert sudah dibuat")).toBeVisible();
  await panel(secondTab).getByRole("button", { name: "Buat alert" }).click();
  const dialog = secondTab.getByRole("dialog", { name: "Ganti alert lamamu?" });
  await expect(dialog).toContainText("Alert sekarangGame");
  const isShown = and(eq(alerts.userId, userId), isNull(alerts.deletedAt));
  expect(await db.$count(alerts, isShown)).toBe(1);
  await dialog.getByRole("button", { name: "Ganti alert" }).click();
  await expect(secondTab.getByText("Alert sudah diganti")).toBeVisible();
  expect(await db.select().from(alerts).where(isShown)).toMatchObject([
    { name: "Data", filters: { posisi: ["data"] } },
  ]);
  await context.close();
});

test("alert lama baru hilang setelah penggantinya tersimpan", async ({
  page,
  context,
}) => {
  const lastSentAt = new Date(Date.now() - 30_000);
  const old = await insertAlert(await signIn(context), {
    active: false,
    lastSentAt,
  });
  await page.goto("/?posisi=data&kota=Depok");
  const open = () =>
    page.getByRole("button", { name: "Buat alert" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Ganti alert lamamu?" });
  await open();
  await expect(dialog).toContainText("Alert sekarangGame <i>, hybrid");
  await dialog.getByRole("button", { name: "Batal" }).click();
  await expect(dialog).toBeHidden();

  await open();
  await context.setOffline(true);
  await dialog.getByRole("button", { name: "Ganti alert" }).click();
  await expect(dialog).toContainText("Alertnya belum dibuat");
  expect(await savedAlert(old.id)).toEqual(old);

  await context.setOffline(false);
  await dialog.getByRole("button", { name: "Ganti alert" }).click();
  await expect(page.getByText("Alert sudah diganti")).toBeVisible();
  const replaced = await savedAlert(old.id);
  expect(replaced).toMatchObject({
    name: "Data, Depok",
    active: true,
    filters: { posisi: ["data"], kota: ["Depok"] },
    lastSentAt,
  });
  expect(replaced.createdAt.getTime()).toBeGreaterThan(old.createdAt.getTime());

  // Alert milik akun lain tidak bisa ikut diganti
  const other = await insertAlert(
    await signIn((await context.browser()?.newContext()) ?? context),
  );
  expect(
    await saveAlert(old.userId, "Curang", parseJobQuery({}), other.id),
  ).toBe("full");
  expect(await savedAlert(other.id)).toEqual(other);
});

test("satu email per hari, dan tautan berhentinya jalan tanpa login", async ({
  page,
  context,
}) => {
  const alert = await insertAlert(await signIn(context));
  expect(await newEmails()).toHaveLength(0);

  await insertJob("Satu");
  const [email, ...others] = await newEmails();
  expect(others).toHaveLength(0);
  expect(email.text).toContain("1 magang baru: Game <i>, hybrid");
  expect(email.text).toContain(`Satu ${mark}`);
  expect(email.html).toContain("Halo Budi, hari ini ada 1 lowongan baru");
  expect(email.html).not.toMatch(/<[bi]>/);
  expect(await newEmails()).toHaveLength(0);

  await insertJob("Dua");
  expect(await newEmails()).toHaveLength(0);
  const sentAt = (await savedAlert(alert.id)).lastSentAt;
  await db
    .update(alerts)
    .set({ lastSentAt: sql`${alerts.lastSentAt} - interval '1 day'` })
    .where(eq(alerts.id, alert.id));
  await db
    .update(jobs)
    .set({ publishedAt: sql`${jobs.publishedAt} - interval '1 day'` })
    .where(eq(jobs.title, `Satu ${mark}`));
  expect(sentAt).not.toBeNull();
  const [next] = await newEmails();
  expect(next.text).toContain(`Dua ${mark}`);
  expect(next.text).not.toContain(`Satu ${mark}`);

  await context.clearCookies();
  await page.setContent(next.html);
  const link = page.getByRole("link", { name: "Matikan alert ini" });
  await page.goto((await link.getAttribute("href")) ?? "");
  // Membuka tautannya saja belum mematikan, karena pemindai email juga membukanya
  expect((await savedAlert(alert.id)).active).toBe(true);
  await page.getByRole("button", { name: "Matikan alert" }).click();
  await expect(
    page.getByRole("heading", { name: "Alert ini sudah mati" }),
  ).toBeVisible();
  expect((await savedAlert(alert.id)).active).toBe(false);
  await page.goto("/matikan-alert/ngawur");
  await expect(
    page.getByRole("heading", { name: "Alert ini sudah mati" }),
  ).toBeVisible();
});

test("alert ke-81 menunggu besok, tetapi email login tetap terkirim", async ({
  page,
  context,
}) => {
  const email = newEmail();
  const userId = await signInAs(context, email);
  const alert = await insertAlert(userId);
  await insertJob("Batas");
  await db.insert(emailLog).values(Array(80).fill({ kind: "alert", userId }));
  expect(await newEmails()).toHaveLength(0);
  expect((await savedAlert(alert.id)).lastSentAt).toBeNull();

  await context.clearCookies();
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Lanjut dengan email" }).click();
  await expect(page).toHaveURL("/masuk/cek-email");
  const logins = sql`${emailLog.kind} = 'login' and ${emailLog.userId} = ${userId}`;
  expect(await db.$count(emailLog, logins)).toBe(1);

  await db
    .update(emailLog)
    .set({ sentAt: sql`now() - interval '1 day'` })
    .where(eq(emailLog.userId, userId));
  expect(await newEmails()).toHaveLength(1);
});

test("kiriman yang ditolak Resend dicoba lagi, yang berhasil tidak", async ({
  context,
}) => {
  const alert = await insertAlert(await signIn(context));
  await insertJob("Resend");
  let status = 500;
  const received: { subject: string }[] = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const part of request) body += part;
    received.push(JSON.parse(body));
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ id: "uji", name: "uji", message: "uji" }));
  }).listen(0);
  const run = () =>
    runWorker({
      RESEND_API_KEY: "uji",
      EMAIL_FROM: "uji@example.com",
      RESEND_BASE_URL: `http://localhost:${(server.address() as AddressInfo).port}`,
    });

  const { stderr } = await run();
  expect(stderr).toContain("Alert gagal dikirim");
  expect(stderr).not.toContain(mark);
  expect((await savedAlert(alert.id)).lastSentAt).toBeNull();
  status = 200;
  await run();
  await run();
  server.close();
  expect(received.map(({ subject }) => subject)).toEqual(
    Array(2).fill("1 magang baru: Game <i>, hybrid"),
  );
  const logs = await db
    .select({ status: emailLog.status })
    .from(emailLog)
    .where(eq(emailLog.userId, alert.userId));
  expect(logs.map(({ status }) => status).toSorted()).toEqual([
    "failed",
    "sent",
  ]);
});

test("alert dimatikan, dihapus, lalu diurungkan dengan status yang sama", async ({
  page,
  context,
}) => {
  const alert = await insertAlert(await signIn(context), { name: "Punyaku" });
  await page.goto("/pengaturan");
  const toggle = page.getByRole("switch", { name: "Alert Punyaku" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(page.getByText("Dimatikan")).toBeVisible();

  await page.getByRole("button", { name: "Hapus alert Punyaku" }).click();
  await expect(page.getByText("Alert “Punyaku” dihapus")).toBeVisible();
  await expect(page.getByText("Belum ada alert")).toBeVisible();
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(toggle).not.toBeChecked();
  await page.reload();
  await expect(toggle).not.toBeChecked();

  await context.setOffline(true);
  await toggle.click();
  await expect(page.getByText("Alert gagal dinyalakan")).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(toggle).toBeChecked();

  const other = await insertAlert(
    await signIn((await context.browser()?.newContext()) ?? context),
  );
  await page
    .locator(`input[value="${alert.id}"]`)
    .evaluate((input: HTMLInputElement, id) => {
      input.value = id;
    }, other.id);
  await toggle.click();
  await expect(toggle).toBeEnabled();
  expect((await savedAlert(other.id)).active).toBe(true);
});

test("hapus akun menghapus semua baris miliknya", async ({ page, context }) => {
  const email = newEmail();
  const userId = await signInAs(context, email);
  await insertAlert(userId);
  await markApplied(userId, "frontend-developer-intern-lumbung-kode");
  const [application] = await listApplications(userId);
  await moveApplication(userId, application.id, "offer");
  const [job] = await db.select({ id: jobs.id }).from(jobs).limit(1);
  await db.insert(savedJobs).values({ userId, jobId: job.id });
  await db.insert(emailLog).values({ kind: "alert", userId });
  await db.insert(loginAttempts).values({ networkHash: hashSender(email) });
  await db.insert(verifications).values({
    id: randomUUID(),
    identifier: randomUUID(),
    value: JSON.stringify({ email }),
    expiresAt: new Date(Date.now() + 60_000),
  });

  // Semua tabel dicari, supaya tabel baru yang lupa dihapus ikut ketahuan
  async function tablesWith(text: string) {
    const { rows } = await db.execute<{ name: string }>(
      sql`select table_name as name from information_schema.tables where table_schema = 'public'`,
    );
    const found = await Promise.all(
      rows.map(async ({ name }) => {
        const result = await db.execute(
          sql`select 1 from ${sql.identifier(name)} as isi where strpos(isi::text, ${text}) > 0`,
        );
        return result.rows.length > 0 ? [name] : [];
      }),
    );
    return found.flat().toSorted();
  }
  expect(await tablesWith(userId)).toEqual([
    "activity_events",
    "alerts",
    "applications",
    "email_log",
    "saved_jobs",
    "sessions",
    "users",
  ]);

  await page.goto("/pengaturan");
  await page
    .getByRole("button", { name: "Hapus akun dan semua data saya" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("1 lowongan tersimpan");
  await expect(dialog).toContainText("1 lamaran");
  await dialog.getByLabel("Ketik “hapus”").fill("ya");
  await dialog.getByRole("button", { name: "Hapus akun" }).click();
  await expect(dialog.getByText("Akunmu belum dihapus")).toBeVisible();
  expect(await db.$count(users, eq(users.id, userId))).toBe(1);

  const cookies = await context.cookies();
  await dialog.getByLabel("Ketik “hapus”").fill("Hapus");
  await dialog.getByRole("button", { name: "Hapus akun" }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Masuk atau daftar" }),
  ).toBeVisible();
  expect(await tablesWith(userId)).toEqual([]);
  expect(await tablesWith(email)).toEqual([]);
  expect(await tablesWith(hashSender(email))).toEqual([]);

  await context.addCookies(cookies);
  await page.goto("/pengaturan");
  await expect(
    page.getByRole("heading", { name: "Masuk untuk mengatur alert dan akun" }),
  ).toBeVisible();
});

test("dari alert, pilihan yang belum punya lowongan tetap bisa dipilih", async ({
  page,
  context,
}) => {
  await signIn(context);
  await page.goto("/?cari=game");
  const position = page.getByRole("button", { name: /^Posisi/ });
  const options = page.locator("#filter-posisi").getByRole("checkbox");
  await position.click();
  await expect(options.first()).toBeVisible();
  expect(await options.count()).toBeLessThan(11);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Buat alert" }).first().click();
  await page.getByRole("button", { name: "Ubah saringan" }).click();
  await position.click();
  await expect(options).toHaveCount(11);
  await options.filter({ hasText: "Cyber Security" }).click();
  await expect(page).toHaveURL("/?cari=game&posisi=cyber_security");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Buat alert" }).first().click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Cyber Security");
  await expect(panel).toContainText("LinkedIn");
  await expect(panel).toContainText("Termasuk");
});
