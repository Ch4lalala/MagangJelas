import { randomInt } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { eq, gte } from "drizzle-orm";
import { db } from "../src/db";
import { sessions, verifications } from "../src/db/schema";

const adminEmail = process.env.ADMIN_EMAIL ?? "";
const startedAt = new Date();

test.skip(!adminEmail, "ADMIN_EMAIL belum diisi di .env");

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
  });
});

test.afterAll(async () => {
  await db.delete(sessions).where(gte(sessions.createdAt, startedAt));
  await db.delete(verifications).where(gte(verifications.createdAt, startedAt));
  await db.$client.end();
});

const emailFiles = async () =>
  (await readdir(".emails").catch(() => [])).toSorted();

async function requestLink(page: Page, email: string) {
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Lanjut dengan email" }).click();
}

async function receiveLink(page: Page) {
  const before = await emailFiles();
  await requestLink(page, adminEmail);
  await expect(page).toHaveURL("/masuk/cek-email");
  await expect.poll(emailFiles).toHaveLength(before.length + 1);

  const text = await readFile(`.emails/${(await emailFiles()).at(-1)}`, "utf8");
  return text.match(/https?:\S+/)?.[0] ?? "";
}

test("admin masuk lewat tautan email yang hanya berlaku sekali", async ({
  page,
}) => {
  const link = await receiveLink(page);
  await page.goto(link);
  await expect(page).toHaveURL("/admin");
  await expect(
    page.getByRole("heading", { name: /\d+ lowongan menunggu/ }),
  ).toBeVisible();
  expect((await page.reload())?.status()).toBe(200);

  await page.context().clearCookies();
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "Tautan masuk sudah tidak berlaku" }),
  ).toBeVisible();
  expect((await page.goto("/admin"))?.status()).toBe(404);
});

test("tautan yang lewat 15 menit ditolak dan bisa diganti", async ({
  page,
}) => {
  const link = await receiveLink(page);
  const [saved] = await db
    .select()
    .from(verifications)
    .where(gte(verifications.createdAt, startedAt));
  const minutes = (saved.expiresAt.getTime() - Date.now()) / 60_000;
  expect(minutes).toBeGreaterThan(14);
  expect(minutes).toBeLessThanOrEqual(15);
  expect(link).not.toContain(saved.identifier.replace("magic-link:", ""));

  await db
    .update(verifications)
    .set({ expiresAt: new Date() })
    .where(eq(verifications.id, saved.id));
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "Tautan masuk sudah tidak berlaku" }),
  ).toBeVisible();
  expect((await page.request.get("/admin")).status()).toBe(404);

  const before = await emailFiles();
  await page.getByRole("button", { name: "Kirim tautan baru" }).click();
  await expect(page).toHaveURL("/masuk/cek-email");
  await expect.poll(emailFiles).toHaveLength(before.length + 1);
});

test("email lain mendapat pesan yang sama tanpa tautan", async ({ page }) => {
  const before = await emailFiles();
  await requestLink(page, "orang.lain@example.com");
  await expect(page).toHaveURL("/masuk/cek-email");
  await expect(page.getByRole("main")).toContainText(
    "Kalau orang.lain@example.com terdaftar, tautannya sudah dikirim",
  );
  await page.waitForTimeout(1000);
  expect(await emailFiles()).toEqual(before);
});

test("kirim ulang menunggu 30 detik dan memberi tahu kalau internet putus", async ({
  page,
  context,
}) => {
  await page.clock.install();
  await requestLink(page, "orang.lain@example.com");
  const resend = page.getByRole("button", { name: "Kirim ulang" });
  await expect(resend).toBeDisabled();
  await page.clock.fastForward(30_000);
  await resend.click();
  await expect(page.getByText("tautan baru sudah dikirim")).toBeVisible();
  await expect(resend).toBeDisabled();

  await page.clock.fastForward(30_000);
  await context.setOffline(true);
  await resend.click();
  await expect(page.getByText("Belum terkirim")).toBeVisible();
  await expect(resend).toBeEnabled();
});

test("percobaan keenam ditahan dengan kode 429", async ({ browser }) => {
  const network = `10.9.${randomInt(256)}.${randomInt(256)}`;
  for (const [index, javaScriptEnabled] of [
    true,
    false,
    true,
    false,
    true,
    false,
  ].entries()) {
    const page = await browser.newPage({
      javaScriptEnabled,
      extraHTTPHeaders: { "x-forwarded-for": network },
    });
    await requestLink(page, "orang.lain@example.com");
    await expect(page).toHaveURL(
      index < 5 ? "/masuk/cek-email" : "/masuk/terlalu-sering",
    );
    if (index === 5) {
      await expect(page.getByText("Kode 429")).toBeVisible();
      expect((await page.reload())?.status()).toBe(429);
    }
    await page.close();
  }
});

test("halaman admin menjawab 404 tanpa masuk", async ({ request }) => {
  for (const path of ["/admin", "/admin/laporan", "/en/admin"]) {
    expect((await request.get(path)).status()).toBe(404);
    expect((await request.post(path)).status()).toBe(404);
  }
});
