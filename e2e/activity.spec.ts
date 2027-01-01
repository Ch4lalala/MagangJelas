import { randomInt } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { and, asc, eq, like } from "drizzle-orm";
import { db } from "../src/db";
import {
  deleteApplication,
  listApplications,
  markApplied,
  moveApplication,
} from "../src/db/applications";
import { deleteSavedJob, saveJob } from "../src/db/saved-jobs";
import {
  activityEvents,
  applications,
  jobs,
  savedJobs,
  users,
} from "../src/db/schema";
import type { Stage } from "../src/lib/application-stage";
import { dateText } from "../src/lib/job-text";
import { addDays, dateInWib, daysBetween } from "../src/lib/wib";
import { signInAs } from "./sign-in";

const title = "Frontend Developer Intern";
const slug = "frontend-developer-intern-lumbung-kode";
const mark = `aktivitas.${randomInt(1e9)}`;
const today = dateInWib(new Date());
const at = (daysAgo: number, time = "12:00") =>
  new Date(`${addDays(today, -daysAgo)}T${time}:00+07:00`);

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

const signIn = (context: BrowserContext) =>
  signInAs(context, `${mark}.${randomInt(1e9)}@example.com`);

const publishedSlugs = async (count: number) =>
  (
    await db
      .select({ slug: jobs.slug })
      .from(jobs)
      .where(eq(jobs.status, "published"))
      .orderBy(asc(jobs.id))
      .limit(count)
  ).map((job) => job.slug);

async function apply(userId: string, jobSlug: string, appliedAt: Date) {
  await markApplied(userId, jobSlug);
  const application = (await listApplications(userId)).find(
    (row) => row.slug === jobSlug,
  );
  if (!application) throw new Error("Lamaran tidak tersimpan");
  await db
    .update(applications)
    .set({ appliedAt })
    .where(eq(applications.id, application.id));
  return application.id;
}

async function move(userId: string, id: number, stage: Stage, movedAt: Date) {
  await moveApplication(userId, id, stage);
  await db
    .update(activityEvents)
    .set({ createdAt: movedAt })
    .where(
      and(
        eq(activityEvents.userId, userId),
        eq(activityEvents.toStatus, stage),
      ),
    );
}

const yearMenu = (page: Page) =>
  page.getByRole("button", { name: /^Tahun aktivitas/ });

async function showYear(page: Page, year: string) {
  const isShown = page.locator(`[data-date^="${year}"]`).first();
  if (await isShown.isVisible()) return;
  await yearMenu(page).click();
  await page.getByRole("button", { name: year, exact: true }).click();
  await expect(isShown).toBeVisible();
}

// Hari yang lewat bisa jatuh di tahun lalu
async function day(page: Page, daysAgo: number) {
  const date = addDays(today, -daysAgo);
  await showYear(page, date.slice(0, 4));
  return page.locator(`[data-date="${date}"]`);
}

async function expectTotal(page: Page, total: number) {
  let sum = 0;
  const years = (await yearMenu(page).count())
    ? [-1, 0].map((add) => String(Number(today.slice(0, 4)) + add))
    : [today.slice(0, 4)];
  for (const year of years) {
    await showYear(page, year);
    const title = page.getByRole("heading", { name: `aktivitas di ${year}` });
    sum += Number.parseInt((await title.textContent()) ?? "", 10) || 0;
  }
  expect(sum).toBe(total);
}

const dayText = (daysAgo: number) => {
  const date = addDays(today, -daysAgo);
  return dateText(
    date,
    date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  );
};

const detail = (page: Page) =>
  page.locator('section[aria-labelledby="rincian-aktivitas"]');

const journey = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: /^Perjalanan/ }),
  });

test("ringkasan sama dengan hitungan tangan", async ({ page, context }) => {
  const userId = await signIn(context);
  const slugs = await publishedSlugs(7);
  const ids: number[] = [];
  for (const [index, daysAgo] of [16, 9, 4, 20, 18, 12, 20].entries()) {
    ids.push(await apply(userId, slugs[index], at(daysAgo)));
  }
  // Dibalas setelah 2, 8, 5, dan 9 hari: rata-ratanya 6
  await move(userId, ids[3], "interview_1", at(18));
  await move(userId, ids[4], "online_test", at(10));
  await move(userId, ids[5], "interview_2", at(7));
  await move(userId, ids[5], "offer", at(1));
  await move(userId, ids[6], "rejected", at(11));

  await page.goto("/lamaran");
  await expect(journey(page)).toContainText("Perjalanan 7 lamaranmu");
  await expect(journey(page)).toContainText(
    "4 sudah dibalas, rata-rata 6 hari setelah melamar.",
  );
  for (const text of [
    "Dilamar 7",
    "Interview 3",
    "Offer 1",
    "Masih berjalan 2",
    "Ditolak 1",
    "Belum ada kabar 3",
    "1 sudah 14 hari atau lebih",
  ]) {
    await expect(journey(page).getByText(text, { exact: true })).toBeVisible();
  }
  // 7 lamaran dan 5 perubahan status
  await expectTotal(page, 12);
  await expect(await day(page, 20)).toHaveAccessibleName(
    `2 aktivitas pada ${dayText(20)}`,
  );
  // Tanggal 18 hari lalu: satu melamar dan satu dibalas
  await (await day(page, 18)).click();
  await expect(detail(page)).toContainText("Melamar 1 lowongan");
  await expect(detail(page)).toContainText("Mengubah status 1 lamaran");
  await expect(detail(page)).toContainText("Sudah melamar menjadi Interview 1");
});

test("pukul 23.30 dan 00.30 WIB masuk hari yang berbeda", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const id = await apply(userId, slug, at(5));
  await move(userId, id, "online_test", at(3, "23:30"));
  await move(userId, id, "interview_1", at(2, "00:30"));
  await page.goto("/lamaran");
  await expect(await day(page, 3)).toHaveAccessibleName(
    `1 aktivitas pada ${dayText(3)}`,
  );
  await (await day(page, 3)).click();
  await expect(detail(page)).toContainText("Sudah melamar menjadi Tes online");
  await (await day(page, 2)).click();
  await expect(detail(page)).toContainText("Tes online menjadi Interview 1");
  await expect(detail(page)).toContainText("1 aktivitas");
});

test("menyimpan dihitung sekali walaupun dihapus lalu diurungkan", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await page.goto(`/lowongan/${slug}`);
  const save = page.getByRole("button", { name: `Simpan ${title}` }).first();
  await save.click();
  await expect
    .poll(() => db.$count(savedJobs, eq(savedJobs.userId, userId)))
    .toBe(1);
  await deleteSavedJob(userId, slug);
  await saveJob(userId, slug);
  await page.goto("/lamaran");
  await expectTotal(page, 1);
  await (await day(page, 0)).click();
  await expect(detail(page)).toContainText("Menyimpan 1 lowongan");
  await detail(page).getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(`/lowongan/${slug}`);
});

test("aktivitas lamaran yang dihapus hilang, dan yang ditandai lagi mulai baru", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const id = await apply(userId, slug, at(9));
  await move(userId, id, "rejected", at(4));
  await deleteApplication(userId, id);
  await page.goto("/lamaran");
  await expect(
    page.getByRole("heading", { name: "Belum ada aktivitas" }),
  ).toBeVisible();
  await expect(journey(page)).toContainText(
    "Diagramnya muncul setelah kamu menandai lamaran pertama.",
  );

  await markApplied(userId, slug);
  await page.reload();
  await expectTotal(page, 1);
  await expect(journey(page)).toContainText("Belum ada yang dibalas.");

  await moveApplication(userId, id, "offer");
  await page.reload();
  await expect(journey(page)).toContainText(
    "1 sudah dibalas, rata-rata di hari yang sama.",
  );
});

test("pergantian tahun memisahkan grafiknya, dan papannya tidak berubah", async ({
  page,
  context,
}) => {
  const [year, lastYear] = [0, -1].map((add) =>
    String(Number(today.slice(0, 4)) + add),
  );
  const userId = await signIn(context);
  const id = await apply(userId, slug, new Date(`${year}-01-01T00:00+07:00`));
  await page.goto("/lamaran");
  const title = page.getByRole("heading", { name: /aktivitas di/ });
  await expect(title).toHaveText(`1 aktivitas di ${year}`);
  await expect(yearMenu(page)).toHaveCount(0);
  // Hari yang belum terjadi tidak bisa diklik
  await expect(page.locator("[data-date]")).toHaveCount(
    daysBetween(`${year}-01-01`, today) + 1,
  );

  await saveJob(userId, slug);
  await db
    .update(activityEvents)
    .set({ createdAt: new Date(`${lastYear}-12-31T23:59+07:00`) })
    .where(eq(activityEvents.userId, userId));
  await page.reload();
  await expect(title).toHaveText(`1 aktivitas di ${year}`);
  await page.locator(`[data-date="${year}-01-01"]`).click();
  await expect(detail(page)).toContainText("Melamar 1 lowongan");
  await showYear(page, lastYear);
  await expect(title).toHaveText(`1 aktivitas di ${lastYear}`);
  await expect(detail(page)).toHaveCount(0);
  await expect(page.locator(`[data-date^="${year}"]`)).toHaveCount(0);
  await page.locator(`[data-date="${lastYear}-12-31"]`).click();
  await expect(detail(page)).toContainText("Menyimpan 1 lowongan");
  await expect(page.locator(`[popovertarget="status-${id}"]`)).toBeVisible();
  await expect(journey(page)).toContainText("Perjalanan 1 lamaranmu");
});

test("kotak bisa dipakai dengan keyboard, dan di HP hari terakhirnya langsung terlihat", async ({
  page,
  context,
}) => {
  const lastYear = String(Number(today.slice(0, 4)) - 1);
  const dayIn = (date: string) =>
    page.locator(`[data-date="${lastYear}-${date}"]`);
  const userId = await signIn(context);
  await apply(userId, slug, new Date(`${lastYear}-12-23T12:00+07:00`));
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/lamaran");
  // Menggulung halaman saja, supaya posisi awal grafiknya tetap teruji
  const scrollToChart = () =>
    page.getByText(/^Sedikit/).scrollIntoViewIfNeeded();
  await scrollToChart();
  await expect(page.locator(`[data-date="${today}"]`)).toBeInViewport();
  await showYear(page, lastYear);
  await scrollToChart();
  await expect(dayIn("12-31")).toBeInViewport();
  await expect(dayIn("01-01")).not.toBeInViewport();
  await expect(page.locator('[data-date][tabindex="0"]')).toHaveCount(1);

  await dayIn("12-31").focus();
  await page.keyboard.press("ArrowRight");
  await expect(dayIn("12-31")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect(dayIn("12-23")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(detail(page)).toContainText("Melamar 1 lowongan");
  await page.getByRole("button", { name: "Tutup rincian" }).focus();
  await page.keyboard.press("Enter");
  await expect(detail(page)).toHaveCount(0);
  await expect(dayIn("12-23")).toBeFocused();
});

test("aktivitas akun lain tidak ikut terhitung", async ({
  page,
  context,
  browser,
}) => {
  const otherContext = await browser.newContext();
  const otherId = await signIn(otherContext);
  await otherContext.close();
  await saveJob(otherId, slug);
  await move(otherId, await apply(otherId, slug, at(3)), "offer", at(1));
  const userId = await signIn(context);
  await apply(userId, slug, at(6));
  await page.goto("/lamaran");
  await expectTotal(page, 1);
});
