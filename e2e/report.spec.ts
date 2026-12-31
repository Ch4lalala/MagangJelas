import { randomInt, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { reports } from "../src/db/schema";

const jobPage = "/lowongan/frontend-developer-intern-lumbung-kode";
const note = `uji e2e ${randomUUID()}`;

const newNetwork = () => ({
  "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
});

test.use({ extraHTTPHeaders: newNetwork() });

test.afterAll(async () => {
  await db.delete(reports).where(eq(reports.note, note));
});

const savedReports = () =>
  db.select().from(reports).where(eq(reports.note, note));

async function sendReport(page: Page) {
  await page.goto(jobPage);
  await page.getByRole("button", { name: "Laporkan lowongan ini" }).click();
  await page.getByText("Meminta uang dari pelamar").click();
  await page.getByLabel("Ceritakan sedikit").fill(note);
  await page.getByRole("button", { name: "Kirim laporan" }).click();
}

test("siapa pun bisa melapor, juga tanpa JavaScript, sampai kirimannya ditahan", async ({
  browser,
}) => {
  for (const [index, javaScriptEnabled] of [
    true,
    false,
    true,
    false,
    true,
  ].entries()) {
    const context = await browser.newContext({ javaScriptEnabled });
    const page = await context.newPage();
    await sendReport(page);
    await expect(page.getByText("Laporanmu sudah kami terima")).toBeVisible();
    await page.getByRole("button", { name: "Tutup" }).last().click();
    await expect(page.getByRole("dialog")).toBeHidden();

    const saved = await savedReports();
    expect(saved).toHaveLength(index + 1);
    expect(saved[0]).toMatchObject({ reason: "asks_money", status: "new" });
    expect((await page.goto(jobPage))?.status()).toBe(200);
    await context.close();
  }

  const page = await browser.newPage();
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await sendReport(page);
  expect((await answer).status()).toBe(429);
  await expect(page.getByText("Terlalu banyak laporan")).toBeVisible();
  await expect(page.getByLabel("Ceritakan sedikit")).toHaveValue(note);
  expect(await savedReports()).toHaveLength(5);
});

test("laporan tidak hilang saat internet putus", async ({ page, context }) => {
  await page.goto(jobPage);
  await page.getByRole("button", { name: "Laporkan lowongan ini" }).click();
  await page.getByText("Alasan lain").click();
  await page.getByLabel("Ceritakan sedikit").fill("Internet putus");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Kirim laporan" }).click();
  await expect(page.getByText("Laporannya belum terkirim")).toBeVisible();
  await expect(page.getByLabel("Alasan lain")).toBeChecked();
  await expect(page.getByLabel("Ceritakan sedikit")).toHaveValue(
    "Internet putus",
  );
});

test("panel yang ditutup saat mengirim tidak terbuka lagi", async ({
  page,
  context,
}) => {
  await context.setExtraHTTPHeaders(newNetwork());
  await page.route("**/lowongan/**", async (route) => {
    if (route.request().method() === "POST") await page.waitForTimeout(500);
    await route.continue();
  });
  const answered = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await sendReport(page);
  await page.keyboard.press("Escape");
  await (await answered).finished();
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "Laporkan lowongan ini" }).click();
  await expect(page.getByText("Laporanmu sudah kami terima")).toBeVisible();
});

test("laporan untuk lowongan yang sudah tutup ditolak", async ({ page }) => {
  // React mengembalikan isi kolomnya kalau diubah sebelum halamannya siap
  await page.goto(jobPage, { waitUntil: "networkidle" });
  await page.locator("input[name=slug]").evaluate((input: HTMLInputElement) => {
    input.value = "business-intelligence-intern-rimba-data";
  });
  await page.getByRole("button", { name: "Laporkan lowongan ini" }).click();
  await page.getByText("Alasan lain").click();
  await page.getByRole("button", { name: "Kirim laporan" }).click();
  await expect(page.getByText("sudah tidak dibuka")).toBeVisible();
});
