import { createHmac, randomInt, randomUUID } from "node:crypto";
import {
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";
import { and, asc, eq, like, sql } from "drizzle-orm";
import { db } from "../src/db";
import { isOpen } from "../src/db/jobs";
import { jobs, savedJobs, sessions, users } from "../src/db/schema";

const secret = process.env.BETTER_AUTH_SECRET ?? "";
const mark = `simpan.${randomInt(1e9)}`;

test.skip(!secret, "BETTER_AUTH_SECRET belum diisi di .env");

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
  await db.$client.end();
});

// Login lewat email sudah diuji di login.spec.ts, jadi di sini sesinya dibuat langsung
async function signIn(context: BrowserContext) {
  const [id, token] = [randomUUID(), randomUUID()];
  await db
    .insert(users)
    .values({ id, name: "Budi", email: `${mark}.${id}@example.com` });
  await db.insert(sessions).values({
    id,
    token,
    userId: id,
    expiresAt: new Date(Date.now() + 7 * 86_400_000),
  });
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: encodeURIComponent(`${token}.${signature}`),
      domain: "localhost",
      path: "/",
      httpOnly: true,
    },
  ]);
  return id;
}

async function saveThree(userId: string) {
  const found = await db
    .select({ id: jobs.id, title: jobs.title, slug: jobs.slug })
    .from(jobs)
    .where(and(sql`${isOpen}`, sql`${jobs.closesAt} is not null`))
    .orderBy(asc(jobs.closesAt))
    .limit(3);
  // Disimpan terbalik, supaya urutannya terbukti bukan dari waktu menyimpan
  for (const job of found.toReversed()) {
    await db.insert(savedJobs).values({ userId, jobId: job.id });
  }
  return found;
}

const card = (page: Page, title: string) =>
  page.getByRole("article").filter({ hasText: title });
const deleteButton = (page: Page, title: string) =>
  page.getByRole("button", { name: `Hapus ${title} dari Tersimpan` });
const message = (page: Page, title: string) =>
  page
    .locator("[aria-live] > div")
    .filter({ hasText: `${title} dihapus dari Tersimpan` });
const undo = (box: Locator) => box.getByRole("button", { name: "Urungkan" });

// Detik berikutnya baru dihitung setelah React menggambar yang sekarang
async function passSeconds(page: Page, seconds: number) {
  for (let second = 0; second < seconds; second++) {
    await page.clock.runFor(1000);
  }
}

test("tanpa akun dan akun baru melihat penjelasan", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Menu utama" })
    .getByRole("link", { name: "Tersimpan" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Masuk untuk menyimpan lowongan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Masuk atau daftar" }),
  ).toHaveAttribute("href", "/masuk?kembali=/tersimpan");

  await signIn(context);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Belum ada yang disimpan" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Lihat lowongan" }).click();
  await expect(page).toHaveURL("/");
});

test("dua hapusan punya pesan sendiri dan yang pertama bisa diurungkan", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const [first, second, third] = await saveThree(userId);
  await page.clock.install();
  await page.goto("/tersimpan");
  await expect(page.getByRole("article").getByRole("heading")).toHaveText([
    first.title,
    second.title,
    third.title,
  ]);

  await deleteButton(page, first.title).click();
  await expect(message(page, first.title)).toBeVisible();
  await deleteButton(page, second.title).click();
  await expect(message(page, second.title)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);

  await undo(message(page, first.title)).click();
  await expect(card(page, first.title)).toBeVisible();
  await expect(message(page, first.title)).toBeHidden();
  await expect(message(page, second.title)).toBeVisible();

  await page.mouse.move(0, 0);
  await passSeconds(page, 11);
  await expect(message(page, second.title)).toBeHidden();
  await page.reload();
  await expect(page.getByRole("article").getByRole("heading")).toHaveText([
    first.title,
    third.title,
  ]);
});

test("hitungan berhenti selama kursor atau fokus ada di pesan", async ({
  page,
  context,
}) => {
  const [first, second] = await saveThree(await signIn(context));
  await page.clock.install();
  await page.goto("/tersimpan");

  await deleteButton(page, first.title).click();
  await message(page, first.title).hover();
  await passSeconds(page, 15);
  await expect(message(page, first.title)).toBeVisible();
  await page.mouse.move(0, 0);
  await passSeconds(page, 11);
  await expect(message(page, first.title)).toBeHidden();

  await page.keyboard.press("Tab");
  await deleteButton(page, second.title).focus();
  await page.keyboard.press("Enter");
  await expect(undo(message(page, second.title))).toBeFocused();
  await passSeconds(page, 15);
  await page.keyboard.press("Enter");
  await expect(card(page, second.title)).toBeVisible();
});

test("menutup tab tidak membatalkan penghapusan", async ({ page, context }) => {
  const userId = await signIn(context);
  const [first] = await saveThree(userId);
  await page.goto("/tersimpan");
  await deleteButton(page, first.title).click();
  await expect(message(page, first.title)).toBeVisible();
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto("/tersimpan");
  await expect(reopened.getByRole("article")).toHaveCount(2);
  await expect(card(reopened, first.title)).toBeHidden();
  const [row] = await db
    .select()
    .from(savedJobs)
    .where(and(eq(savedJobs.userId, userId), eq(savedJobs.jobId, first.id)));
  expect(row.deletedAt).not.toBeNull();
});

test("yang sudah tutup dipisah dan tetap bisa diurungkan", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const [closed] = await db
    .select({ id: jobs.id, title: jobs.title })
    .from(jobs)
    .where(
      and(
        eq(jobs.status, "published"),
        sql`${jobs.closesAt} is not null`,
        sql`not (${isOpen})`,
      ),
    )
    .limit(1);
  await db.insert(savedJobs).values({ userId, jobId: closed.id });
  await page.goto("/tersimpan");
  await expect(
    page.getByRole("heading", { name: "Sudah tutup" }),
  ).toBeVisible();
  await expect(card(page, closed.title)).toContainText(/Tutup \d+ \S+$/);

  await deleteButton(page, closed.title).click();
  await undo(message(page, closed.title)).click();
  await expect(card(page, closed.title)).toBeVisible();
});

test("gagal karena internet putus bisa dicoba lagi", async ({
  page,
  context,
}) => {
  const [first] = await saveThree(await signIn(context));
  await page.goto("/tersimpan");
  await expect(deleteButton(page, first.title)).toBeVisible();
  const retry = page.getByRole("button", { name: "Coba lagi" });

  await context.setOffline(true);
  await deleteButton(page, first.title).click();
  await expect(page.getByText("Lowongan gagal dihapus")).toBeVisible();
  await context.setOffline(false);
  await retry.click();
  await expect(message(page, first.title)).toBeVisible();

  await context.setOffline(true);
  await undo(message(page, first.title)).click();
  await expect(page.getByText("Lowongan gagal disimpan")).toBeVisible();
  await context.setOffline(false);
  await retry.click();
  await expect(card(page, first.title)).toBeVisible();
  await expect(retry).toBeHidden();
});

test("sesi yang habis diminta masuk lagi saat menghapus dan mengurungkan", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const [first, second] = await saveThree(userId);
  await page.goto("/tersimpan");
  await deleteButton(page, first.title).click();
  await expect(message(page, first.title)).toBeVisible();
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await undo(message(page, first.title)).click();
  await expect(page).toHaveURL(
    `/masuk/perlu-masuk-lagi?simpan=${first.slug}&kembali=%2Ftersimpan`,
  );

  await context.clearCookies();
  const otherId = await signIn(context);
  await saveThree(otherId);
  await page.goto("/tersimpan");
  await expect(deleteButton(page, second.title)).toBeVisible();
  await db.delete(sessions).where(eq(sessions.userId, otherId));
  await deleteButton(page, second.title).click();
  await expect(page).toHaveURL("/masuk/perlu-masuk-lagi?kembali=%2Ftersimpan");
  expect(
    await db.$count(
      savedJobs,
      and(eq(savedJobs.userId, otherId), sql`${savedJobs.deletedAt} is null`),
    ),
  ).toBe(3);
});

test("tanpa JavaScript hapusannya tetap jalan", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const [first] = await saveThree(await signIn(context));
  const page = await context.newPage();
  await page.goto("/tersimpan");
  await deleteButton(page, first.title).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await context.close();
});
