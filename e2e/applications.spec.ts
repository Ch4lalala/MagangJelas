import { randomInt } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { eq, like } from "drizzle-orm";
import { db } from "../src/db";
import { markApplied } from "../src/db/applications";
import { saveJob } from "../src/db/saved-jobs";
import { applications, savedJobs, sessions, users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const slug = "frontend-developer-intern-lumbung-kode";
const jobPage = `/lowongan/${slug}`;
const applyUrl = `https://lumbungkode.example/karier/${slug}`;
const closedJob = "business-intelligence-intern-rimba-data";
const mark = `lamar.${randomInt(1e9)}`;

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

test.beforeEach(({ context }) =>
  context.route(/\.example\//, (route) =>
    route.fulfill({ body: "Halaman lamaran" }),
  ),
);

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

const signIn = (context: BrowserContext) =>
  signInAs(context, `${mark}.${randomInt(1e9)}@example.com`);

const appliedCount = (userId: string) =>
  db.$count(applications, eq(applications.userId, userId));

const appliedLabel = (page: Page) =>
  page.getByText("Sudah melamar", { exact: true });

const markButton = (page: Page) =>
  page.getByRole("button", { name: "Tandai sudah melamar" });

// Alamat yang sama dengan yang dibuka tautan di email dan jawaban Google
async function finishLogin(page: Page, linkName: string) {
  const link = page.getByRole("link", { name: linkName });
  const href = await link.getAttribute("href");
  return href?.replace("/masuk?", "/masuk/selesai?") ?? "";
}

test("lamar tanpa akun, masuk, melamar, lalu ditandai", async ({
  page,
  context,
}) => {
  await page.goto(jobPage);
  await page.getByRole("link", { name: "Lamar sekarang" }).click();
  await expect(
    page.getByRole("dialog", { name: "Masuk untuk melamar" }),
  ).toBeVisible();
  const loginDone = await finishLogin(page, "Lamar sekarang");

  const userId = await signIn(context);
  await saveJob(userId, slug);
  await page.goto(loginDone);
  await expect(page).toHaveURL(jobPage);
  const question = page.getByText("Sudah melamar di Lumbung Kode?");
  await expect(question).toBeHidden();

  const apply = page.getByRole("link", { name: "Lamar sekarang" });
  const [company] = await Promise.all([
    context.waitForEvent("page"),
    apply.click(),
  ]);
  await expect(company).toHaveURL(applyUrl);
  await company.close();
  await expect(question).toBeInViewport();
  await page.getByRole("button", { name: "Belum" }).click();
  await expect(question).toBeHidden();
  await expect(markButton(page)).toBeFocused();
  expect(await appliedCount(userId)).toBe(0);

  await Promise.all([context.waitForEvent("page"), apply.click()]);
  await page.getByRole("button", { name: "Sudah", exact: true }).click();
  await expect(appliedLabel(page)).toBeVisible();
  await page.reload();
  await expect(appliedLabel(page)).toBeVisible();
  await expect(apply).toHaveAttribute("href", applyUrl);

  const [application] = await db
    .select()
    .from(applications)
    .where(eq(applications.userId, userId));
  expect(application).toMatchObject({
    status: "applied",
    jobSnapshot: { slug, title: "Frontend Developer Intern" },
  });
  const [saved] = await db
    .select()
    .from(savedJobs)
    .where(eq(savedJobs.userId, userId));
  expect(saved.deletedAt).not.toBeNull();
});

test("tandai tanpa akun langsung tercatat setelah masuk, tidak lewat tautan lama", async ({
  page,
  context,
}) => {
  await page.goto(jobPage);
  await page.getByRole("link", { name: "Tandai sudah melamar" }).click();
  await expect(
    page.getByRole("dialog", { name: "Masuk untuk menandai lamaran" }),
  ).toBeVisible();
  const loginDone = await finishLogin(page, "Tandai sudah melamar");

  const userId = await signIn(context);
  await db
    .update(sessions)
    .set({ createdAt: new Date(Date.now() - 120_000) })
    .where(eq(sessions.userId, userId));
  await page.goto(loginDone);
  await expect(page).toHaveURL(jobPage);
  expect(await appliedCount(userId)).toBe(0);

  await context.clearCookies();
  await signIn(context);
  await page.goto(loginDone);
  await expect(page).toHaveURL(jobPage);
  await expect(appliedLabel(page)).toBeVisible();
});

test("lowongan tutup hanya bisa dibaca yang pernah melamar", async ({
  page,
  context,
  request,
}) => {
  const path = `/lowongan/${closedJob}`;
  const userId = await signIn(context);
  expect((await page.goto(path))?.status()).toBe(410);
  await markApplied(userId, closedJob);
  expect((await page.goto(path))?.status()).toBe(200);
  await expect(page.getByText("Sudah tutup", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Ditutup /)).toBeVisible();
  await expect(appliedLabel(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "Lamar sekarang" })).toHaveCount(
    0,
  );

  expect((await request.get(path)).status()).toBe(410);
  await context.clearCookies();
  await signIn(context);
  expect((await page.goto(path))?.status()).toBe(410);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Lowongan ini sudah tutup",
  );
});

test("gagal ditandai bisa dicoba lagi, dan sesi habis diminta masuk", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await page.goto(jobPage);
  await context.setOffline(true);
  await markButton(page).click();
  await expect(page.getByText("Lamaran gagal ditandai")).toBeVisible();
  await context.setOffline(false);

  await db.delete(sessions).where(eq(sessions.userId, userId));
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(
    page.getByRole("heading", { name: "Kamu perlu masuk lagi" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/masuk\\?lamar=${slug}&kembali=`));
  expect(await appliedCount(userId)).toBe(0);
});

test("tanpa JavaScript lamaran tetap bisa ditandai", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  await signIn(context);
  const page = await context.newPage();
  await page.goto(jobPage);
  await markButton(page).click();
  await expect(appliedLabel(page)).toBeVisible();
  await context.close();
});
