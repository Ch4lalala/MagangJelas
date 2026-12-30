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
import { addDays, dateInWib } from "../src/lib/wib";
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

const day = (page: Page, daysAgo: number) =>
  page.locator(`[data-date="${addDays(today, -daysAgo)}"]`);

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
  await expect(
    page.getByRole("heading", { name: "12 aktivitas dalam setahun terakhir" }),
  ).toBeVisible();
  await expect(day(page, 20)).toHaveAccessibleName(
    `2 aktivitas pada ${dayText(20)}`,
  );
  // Tanggal 18 hari lalu: satu melamar dan satu dibalas
  await day(page, 18).click();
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
  await expect(day(page, 3)).toHaveAccessibleName(
    `1 aktivitas pada ${dayText(3)}`,
  );
  await day(page, 3).click();
  await expect(detail(page)).toContainText("Sudah melamar menjadi Tes online");
  await day(page, 2).click();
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
  await expect(
    page.getByRole("heading", { name: "1 aktivitas dalam setahun terakhir" }),
  ).toBeVisible();
  await day(page, 0).click();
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
  await expect(
    page.getByRole("heading", { name: "1 aktivitas dalam setahun terakhir" }),
  ).toBeVisible();
  await expect(journey(page)).toContainText("Belum ada yang dibalas.");

  await moveApplication(userId, id, "offer");
  await page.reload();
  await expect(journey(page)).toContainText(
    "1 sudah dibalas, rata-rata di hari yang sama.",
  );
});

test("kotak bisa dipakai dengan keyboard dan mulai dari hari ini di HP", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await apply(userId, slug, at(8));
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/lamaran");
  await day(page, 0).scrollIntoViewIfNeeded();
  await expect(day(page, 0)).toBeInViewport();
  await expect(page.locator('[data-date][tabindex="0"]')).toHaveCount(1);

  await day(page, 0).focus();
  await page.keyboard.press("ArrowRight");
  await expect(day(page, 0)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect(day(page, 8)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(detail(page)).toContainText("Melamar 1 lowongan");
  await page.getByRole("button", { name: "Tutup rincian" }).focus();
  await page.keyboard.press("Enter");
  await expect(detail(page)).toHaveCount(0);
  await expect(day(page, 8)).toBeFocused();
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
  await expect(
    page.getByRole("heading", { name: "1 aktivitas dalam setahun terakhir" }),
  ).toBeVisible();
});
