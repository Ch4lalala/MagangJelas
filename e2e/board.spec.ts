import { randomInt } from "node:crypto";
import {
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";
import { and, eq, inArray, like } from "drizzle-orm";
import { db } from "../src/db";
import { listApplications, markApplied } from "../src/db/applications";
import {
  activityEvents,
  applications,
  jobs,
  sessions,
  users,
} from "../src/db/schema";
import { shortDateText } from "../src/lib/job-text";
import { dateInWib } from "../src/lib/wib";
import { signInAs } from "./sign-in";

const slug = "frontend-developer-intern-lumbung-kode";
const title = "Frontend Developer Intern";
const mark = `papan.${randomInt(1e9)}`;
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

const signIn = (context: BrowserContext) =>
  signInAs(context, `${mark}.${randomInt(1e9)}@example.com`);

async function signInWithApplication(context: BrowserContext) {
  const userId = await signIn(context);
  await markApplied(userId, slug);
  return userId;
}

const savedApplication = async (userId: string) =>
  (
    await db.select().from(applications).where(eq(applications.userId, userId))
  )[0];

const column = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

const cardIn = (page: Page, name: string) =>
  column(page, name).getByRole("listitem").filter({ hasText: title });

const statusButton = (page: Page, stage: string) =>
  page.getByRole("button", { name: `Status ${title}: ${stage}` });

async function choose(page: Page, stage: string, choice: string) {
  await statusButton(page, stage).click();
  await page.getByRole("button", { name: choice, exact: true }).click();
}

// Sebelum JavaScript siap, kartu belum bisa digeser, dan pilihan status dikirim
// sebagai formulir biasa lalu halamannya dimuat ulang
const waitUntilReady = (page: Page) =>
  page.locator('[id^="DndLiveRegion"]').waitFor({ state: "attached" });

// Muat ulang saat perintahnya masih berjalan akan membatalkannya
const reloadWhenSaved = async (page: Page, userId: string, status: string) => {
  await expect
    .poll(async () => (await savedApplication(userId)).status)
    .toBe(status);
  await page.reload();
};

async function drag(page: Page, fromColumn: string, toColumn: string) {
  await waitUntilReady(page);
  // Klik sebelumnya bisa menggulir kartunya ke luar layar, dan hover mengembalikannya
  await cardIn(page, fromColumn)
    .getByRole("link", { name: title })
    .hover({ position: { x: 20, y: 10 } });
  const to = await column(page, toColumn).boundingBox();
  if (!to) throw new Error("Papan tidak tampil");
  await page.mouse.down();
  await page.mouse.move(to.x + 60, to.y + 120, { steps: 10 });
  await page.mouse.up();
}

test("status diubah dengan menggeser kartu", async ({ page, context }) => {
  const userId = await signInWithApplication(context);
  await page.goto("/lamaran");
  await drag(page, "Sudah melamar", "Offer");
  await expect(cardIn(page, "Offer")).toBeVisible();
  await expect(page).toHaveURL("/lamaran");

  await reloadWhenSaved(page, userId, "offer");
  await expect(cardIn(page, "Offer")).toBeVisible();
  await expect(cardIn(page, "Sudah melamar")).toHaveCount(0);
});

test("tahap interview dipilih di kartunya, dan tanggalnya ikut berubah", async ({
  page,
  context,
}) => {
  const userId = await signInWithApplication(context);
  const appliedAt = daysAgo(20);
  await db
    .update(applications)
    .set({ appliedAt })
    .where(eq(applications.userId, userId));
  await page.goto("/lamaran");
  const [appliedOn, today] = [appliedAt, new Date()].map((date) =>
    shortDateText(dateInWib(date)),
  );
  await expect(cardIn(page, "Sudah melamar")).toContainText(appliedOn);
  await expect(page.getByText("20 hari belum ada kabar")).toBeVisible();

  await drag(page, "Sudah melamar", "Interview");
  await choose(page, "Interview", "Interview 5");
  await expect(statusButton(page, "Interview 5")).toBeVisible();
  await expect
    .poll(async () => (await savedApplication(userId)).interviewStep)
    .toBe("interview_5");
  await page.reload();
  await expect(statusButton(page, "Interview 5")).toBeVisible();
  await expect(cardIn(page, "Interview")).toContainText(today);
  await expect(cardIn(page, "Interview")).toContainText(`Melamar ${appliedOn}`);
  await expect(page.getByText("belum ada kabar")).toHaveCount(0);

  await drag(page, "Interview", "Ditolak");
  await reloadWhenSaved(page, userId, "rejected");
  await expect(cardIn(page, "Ditolak")).toBeVisible();
  expect((await savedApplication(userId)).interviewStep).toBeNull();
  const events = await db
    .select()
    .from(activityEvents)
    .where(eq(activityEvents.userId, userId))
    .orderBy(activityEvents.id);
  expect(events.map((event) => [event.fromStatus, event.toStatus])).toEqual([
    ["applied", "interview"],
    ["interview", "interview_5"],
    ["interview_5", "rejected"],
  ]);
});

test("semuanya bisa dengan keyboard, dan fokusnya ikut kartunya", async ({
  page,
  context,
}) => {
  const userId = await signInWithApplication(context);
  await page.goto("/lamaran");
  const handle = page.getByRole("button", { name: `Geser ${title}` });
  await waitUntilReady(page);
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(
    page.getByText(`${title} di kolom Sudah melamar.`),
  ).toBeAttached();
  // dnd-kit baru mendengarkan panah sesaat setelah kartunya diangkat
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(`${title} di kolom Interview.`)).toBeAttached();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(`${title} di kolom Offer.`)).toBeAttached();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(`${title} di kolom Interview.`)).toBeAttached();
  await page.keyboard.press("Space");
  await expect(cardIn(page, "Interview")).toBeVisible();
  await expect(handle).toBeFocused();
  await reloadWhenSaved(page, userId, "interview");
  await expect(cardIn(page, "Interview")).toBeVisible();

  await waitUntilReady(page);
  await statusButton(page, "Interview").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Tes online" })).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Interview 4" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(statusButton(page, "Interview 4")).toBeFocused();
  await expect
    .poll(async () => (await savedApplication(userId)).interviewStep)
    .toBe("interview_4");
  await page.reload();
  await expect(statusButton(page, "Interview 4")).toBeVisible();
});

test("pilihan di bawah kartu mengikuti kolomnya", async ({ page, context }) => {
  const userId = await signInWithApplication(context);
  const steps = [
    "Tes online",
    ...[1, 2, 3, 4, 5].map((step) => `Interview ${step}`),
  ];
  for (const [status, name, stages] of [
    ["applied", "Sudah melamar", []],
    ["interview", "Interview", steps],
    ["offer", "Offer", []],
    ["rejected", "Ditolak", []],
  ] as const) {
    await db
      .update(applications)
      .set({ status })
      .where(eq(applications.userId, userId));
    await page.goto("/lamaran");
    await statusButton(page, name).click();
    await expect(
      page.locator("[popover]:popover-open").getByRole("button"),
    ).toHaveText([...stages, "Tulis catatan", "Hapus lamaran"]);
  }
});

test("lima belas lamaran digulir di dalam kolomnya", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const slugs = await db
    .select({ slug: jobs.slug })
    .from(jobs)
    .where(eq(jobs.status, "published"))
    .limit(15);
  for (const job of slugs) await markApplied(userId, job.slug);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/lamaran");
  const list = column(page, "Sudah melamar").getByRole("list");
  await expect(list.getByRole("listitem")).toHaveCount(15);
  await expect(column(page, "Sudah melamar")).toContainText("15");
  const lastCard = list.getByRole("listitem").last();
  await expect(lastCard).not.toBeInViewport();
  expect((await list.boundingBox())?.height).toBe(540);

  await list.hover();
  await page.mouse.wheel(0, 5000);
  await expect(lastCard).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("halaman tetap bisa digulir dari atas kartu di HP", async ({
  page,
  context,
}) => {
  await signInWithApplication(context);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/lamaran");
  await cardIn(page, "Sudah melamar").hover();
  await page.mouse.wheel(0, 200);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
});

test("lamaran dihapus lalu diurungkan, catatan dan tanggalnya kembali", async ({
  page,
  context,
}) => {
  const userId = await signInWithApplication(context);
  await page.goto("/lamaran");
  await drag(page, "Sudah melamar", "Interview");
  await choose(page, "Interview", "Interview 1");
  await expect(statusButton(page, "Interview 1")).toBeVisible();
  await expect
    .poll(async () => (await savedApplication(userId)).interviewStep)
    .toBe("interview_1");
  await db
    .update(activityEvents)
    .set({ createdAt: daysAgo(3) })
    .where(eq(activityEvents.userId, userId));

  await choose(page, "Interview 1", "Tulis catatan");
  const note = page.getByRole("textbox", { name: `Catatan ${title}` });
  await expect(note).toBeFocused();
  await note.fill("29 Des jam 10.00\nSiapkan demo");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(note).toHaveCount(0);
  await page.reload();
  const card = cardIn(page, "Interview");
  await expect(card).toContainText("Siapkan demo");
  const text = await card.innerText();
  expect(text).toContain(shortDateText(dateInWib(daysAgo(3))));

  await choose(page, "Interview 1", "Hapus lamaran");
  await expect(page.getByText(`${title} dihapus dari lamaran`)).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByText("Mulai dari sini")).toBeVisible();
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(card).toBeVisible();
  await page.reload();
  expect(await card.innerText()).toBe(text);
});

test("catatan yang batal ditulis tidak tersimpan", async ({
  page,
  context,
}) => {
  const userId = await signInWithApplication(context);
  await page.goto("/lamaran");
  for (const cancel of [
    () => page.keyboard.press("Escape"),
    () => page.getByRole("button", { name: "Batal" }).click(),
  ]) {
    await choose(page, "Sudah melamar", "Tulis catatan");
    await page.getByRole("textbox").fill("Tidak jadi");
    await cancel();
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(statusButton(page, "Sudah melamar")).toBeFocused();
  }
  expect((await savedApplication(userId)).note).toBeNull();
});

test("yang dihapus lalu ditandai lagi menjadi lamaran baru", async ({
  page,
  context,
}) => {
  const userId = await signInWithApplication(context);
  await db
    .update(applications)
    .set({
      status: "rejected",
      note: "Catatan lama",
      appliedAt: daysAgo(30),
      deletedAt: new Date(),
    })
    .where(eq(applications.userId, userId));
  await page.goto(`/lowongan/${slug}`);
  await page.getByRole("button", { name: "Tandai sudah melamar" }).click();
  await expect(page.getByText("Sudah melamar", { exact: true })).toBeVisible();
  await page.goto("/lamaran");
  await expect(cardIn(page, "Sudah melamar")).toBeVisible();
  const application = await savedApplication(userId);
  expect(application).toMatchObject({ status: "applied", note: null });
  expect(application.appliedAt.getTime()).toBeGreaterThan(daysAgo(1).getTime());
});

test("label di halaman lowongan sama untuk semua status, sampai lamarannya dihapus", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const markButton = page.getByRole("button", { name: "Tandai sudah melamar" });
  const label = page.getByText("Sudah melamar", { exact: true });
  const boxHeight = async (part: Locator) =>
    (await part.locator("..").boundingBox())?.height;

  await page.goto(`/lowongan/${slug}`);
  const height = await boxHeight(markButton);
  await markButton.click();
  await expect(label).toBeVisible();
  expect(await boxHeight(label)).toBe(height);

  await page.goto("/lamaran");
  await drag(page, "Sudah melamar", "Interview");
  await reloadWhenSaved(page, userId, "interview");
  const jobLink = cardIn(page, "Interview").getByRole("link", { name: title });
  await jobLink.click();
  await expect(page).toHaveURL(`/lowongan/${slug}`);
  await expect(label).toBeVisible();
  await expect(statusButton(page, "Interview")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Lamar sekarang" }),
  ).toBeVisible();

  await page.goBack();
  await choose(page, "Interview", "Hapus lamaran");
  await expect(page.getByText("dihapus dari lamaran")).toBeVisible();
  await page.goto(`/lowongan/${slug}`);
  await expect(markButton).toBeVisible();
  await expect(label).toHaveCount(0);
});

test("lowongan yang ditarik admin tetap ada di papan tanpa tautan", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  const [hidden] = await db
    .select()
    .from(jobs)
    .where(inArray(jobs.status, ["hidden", "removed"]))
    .limit(1);
  await db
    .insert(applications)
    .values({ userId, jobId: hidden.id, jobSnapshot: {} });
  await page.goto("/lamaran");
  const card = column(page, "Sudah melamar").getByRole("listitem");
  await expect(card).toContainText(hidden.title);
  await expect(card).toContainText("Lowongannya sudah tidak ditampilkan");
  await expect(card.getByRole("link")).toHaveCount(0);
});

test("lamaran akun lain tidak terlihat dan tidak bisa diubah", async ({
  page,
  context,
  browser,
}) => {
  const otherContext = await browser.newContext();
  const otherId = await signInWithApplication(otherContext);
  await otherContext.close();
  const other = await savedApplication(otherId);
  await signInWithApplication(context);
  await page.goto("/lamaran");
  await expect(page.getByRole("button", { name: /^Status/ })).toHaveCount(1);

  for (const [change, message] of [
    [() => drag(page, "Sudah melamar", "Offer"), "Status gagal diubah"],
    [
      () => choose(page, "Sudah melamar", "Hapus lamaran"),
      "Lamaran gagal dihapus",
    ],
  ] as const) {
    await page.route("**/lamaran", async (route) => {
      const body = route.request().postData();
      if (!body) return route.fallback();
      await route.continue({
        postData: body.replace(/(name="[^"]*id"\r\n\r\n)\d+/, `$1${other.id}`),
      });
    });
    await change();
    await expect(page.getByText(message)).toBeVisible();
    await expect(cardIn(page, "Sudah melamar")).toBeVisible();
    await page.unroute("**/lamaran");
  }
  expect(await savedApplication(otherId)).toEqual(other);
});

test("gagal diubah kembali ke kolomnya dan bisa dicoba lagi", async ({
  page,
  context,
}) => {
  const userId = await signInWithApplication(context);
  await page.goto("/lamaran");
  await context.setOffline(true);
  await drag(page, "Sudah melamar", "Offer");
  await expect(page.getByText("Status gagal diubah")).toBeVisible();
  await expect(cardIn(page, "Sudah melamar")).toBeVisible();
  await context.setOffline(false);
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(cardIn(page, "Offer")).toBeVisible();
  await expect
    .poll(async () => (await savedApplication(userId)).status)
    .toBe("offer");

  // Halaman balasannya digambar setelah status tersimpan, dan masih butuh sesinya
  await (await answer).finished();
  await db.delete(sessions).where(and(eq(sessions.userId, userId)));
  await drag(page, "Offer", "Ditolak");
  await expect(
    page.getByRole("heading", { name: "Kamu perlu masuk lagi" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Masuk", exact: true }),
  ).toHaveAttribute("href", /kembali=%2Flamaran/);
  expect((await listApplications(userId))[0].status).toBe("offer");
});

test("belum masuk dan belum pernah melamar diberi langkah pertama", async ({
  page,
  context,
}) => {
  await page.goto("/lamaran");
  await expect(
    page.getByRole("heading", { name: "Masuk untuk memantau lamaranmu" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Masuk atau daftar" }),
  ).toHaveAttribute("href", "/masuk?kembali=/lamaran");
  await signIn(context);
  await page.reload();
  await expect(page.getByText("Mulai dari sini")).toBeVisible();
  await page.getByRole("link", { name: "Lihat lowongan" }).click();
  await expect(page).toHaveURL("/");
});
