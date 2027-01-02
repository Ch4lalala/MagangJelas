import { randomInt } from "node:crypto";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const closedJob = "/lowongan/business-intelligence-intern-rimba-data";
const englishJob = "/lowongan/software-engineering-intern-harbor-finch";
const email = `detail.${randomInt(1e9)}@example.com`;

test.afterAll(() => db.delete(users).where(eq(users.email, email)));

test("kartu membuka detail, dan tombol lamar membuka alamat perusahaan di tab baru", async ({
  page,
  context,
}) => {
  await signInAs(context, email);
  await context.route(/\.example\//, (route) =>
    route.fulfill({ body: "Halaman lamaran" }),
  );
  await page.goto("/?cari=frontend");
  await page
    .getByRole("link", { name: "Frontend Developer Intern", exact: true })
    .click();
  await expect(page).toHaveURL(
    "/lowongan/frontend-developer-intern-lumbung-kode",
  );
  await expect(page.getByText("Rp2,5 juta per bulan")).toBeVisible();

  const [newTab] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: "Lamar sekarang" }).click(),
  ]);
  await expect(newTab).toHaveURL(
    "https://lumbungkode.example/karier/frontend-developer-intern-lumbung-kode",
  );
  await expect(page).toHaveURL(/\/lowongan\/frontend/);
});

test("lowongan tutup menjawab 410 dan menawarkan lowongan yang masih buka", async ({
  page,
  request,
}) => {
  for (const path of [
    closedJob,
    "/lowongan/site-reliability-intern-awan-lestari",
  ]) {
    expect((await request.head(path)).status()).toBe(410);
  }

  await page.goto(closedJob);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Lowongan ini sudah tutup",
  );
  await expect(page.getByRole("article")).toHaveCount(3);
  await page.getByRole("article").first().getByRole("link").first().click();
  await expect(
    page.getByRole("link", { name: "Lamar sekarang" }),
  ).toBeVisible();
});

test("lowongan yang belum disetujui, ditolak, atau disembunyikan menjawab 404", async ({
  request,
}) => {
  for (const slug of [
    "ios-developer-intern-lumbung-kode",
    "unpaid-social-media-developer-intern-nusa-piksel",
    "system-administrator-intern-awan-lestari",
    "tidak-ada",
  ]) {
    expect((await request.get(`/lowongan/${slug}`)).status()).toBe(404);
  }
});

test("teks asli bisa dilihat dan dikembalikan, juga tanpa JavaScript", async ({
  browser,
}) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled });
    const page = await context.newPage();
    const translated = page.getByText("Menulis tes untuk kode yang diubah");
    const original = page.getByText("Write tests for the code you change");

    await page.goto(englishJob);
    await expect(translated).toBeVisible();
    await page.getByRole("link", { name: "Lihat teks asli" }).click();
    await expect(page).toHaveURL(`${englishJob}?teks=asli`);
    await expect(original).toBeVisible();
    await expect(
      page.locator("[lang=en]").filter({ has: original }),
    ).toHaveCount(1);
    await expect(translated).toHaveCount(0);
    await page.reload();
    await expect(original).toBeVisible();

    await page.getByRole("link", { name: "Lihat terjemahan" }).click();
    await expect(translated).toBeVisible();

    await context.close();
  }
});

test("lowongan berbahasa Indonesia tidak punya keterangan dan tombol terjemahan", async ({
  page,
}) => {
  const indonesianJob = "/lowongan/frontend-developer-intern-lumbung-kode";
  for (const path of [indonesianJob, `${indonesianJob}?teks=asli`]) {
    await page.goto(path);
    await expect(
      page.getByText("Menulis tes untuk kode yang diubah"),
    ).toBeVisible();
    await expect(page.getByText("bahasa Inggris")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Lihat te/ })).toHaveCount(0);
  }
});

test("pengunjung tidak melihat sumber lowongan dan tautannya", async ({
  page,
}) => {
  const path = "/lowongan/android-engineer-intern-harbor-finch";
  const response = await page.goto(path);
  expect(await response?.text()).not.toContain("linkedin.example");
  await expect(page.getByText("Terakhir dicek")).toBeVisible();
  await expect(page.getByText(/Sumber|Baca penjelasan/)).toHaveCount(0);
  await expect(page.getByText("Yang akan kamu kerjakan")).toHaveCount(0);
  await expect(page.getByText("Diterjemahkan")).toHaveCount(0);
});
