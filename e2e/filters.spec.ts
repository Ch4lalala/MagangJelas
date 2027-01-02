import { expect, type Page, test } from "@playwright/test";
import { and, eq, ne } from "drizzle-orm";
import { db } from "../src/db";
import { isOpen } from "../src/db/jobs";
import { jobs } from "../src/db/schema";

const cards = (page: Page) => page.getByRole("article");
const results = (page: Page) => page.getByRole("main").getByRole("status");

async function choose(page: Page, menu: string, option: string) {
  const button = page.getByRole("button", { name: new RegExp(`^${menu}`) });
  await button.click();
  await page.getByRole("checkbox", { name: new RegExp(`^${option}`) }).click();
  await expect(button).toHaveAccessibleName(new RegExp(option));
  await page.keyboard.press("Escape");
}

test("tiga saringan bisa dibuka di jendela lain, dan tombol kembali membatalkan yang terakhir", async ({
  page,
  browser,
}) => {
  await page.goto("/?halaman=2");
  await choose(page, "Mode kerja", "Hybrid");
  await choose(page, "Lama magang", "4–6 bulan");
  await expect(page).toHaveURL("/?mode=hybrid&lama=4-6");
  const afterTwo = await cards(page).allInnerTexts();

  await choose(page, "Posisi", "Software Engineer");
  await expect(page).toHaveURL(
    "/?posisi=software_engineer&mode=hybrid&lama=4-6",
  );
  const afterThree = await cards(page).allInnerTexts();
  expect(afterThree.length).toBeGreaterThan(0);
  expect(afterThree.length).toBeLessThan(afterTwo.length);

  const other = await (await browser.newContext()).newPage();
  await other.goto(page.url());
  expect(await cards(other).allInnerTexts()).toEqual(afterThree);

  await page.goBack();
  await expect(page).toHaveURL("/?mode=hybrid&lama=4-6");
  await expect(cards(page)).toHaveCount(afterTwo.length);
  await expect(
    page.getByRole("button", { name: "Posisi", exact: true }),
  ).toBeVisible();
});

test("tautan lama dengan parameter bayaran tetap terbuka", async ({ page }) => {
  await page.goto("/?mode=hybrid");
  const expected = await cards(page).allInnerTexts();
  expect(expected.length).toBeGreaterThan(0);
  const old = await page.goto("/?mode=hybrid&bayaran=2-4&urut=bayaran");
  expect(old?.status()).toBe(200);
  expect(await cards(page).allInnerTexts()).toEqual(expected);
  await expect(page.getByRole("button", { name: /Bayaran/ })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Urutkan Terbaru" }),
  ).toBeVisible();
});

test("lowongan untuk mahasiswa dan fresh graduate muncul di kedua pilihan", async ({
  page,
}) => {
  const both = cards(page).filter({ hasText: "Backend Developer Intern" });
  const studentOnly = cards(page).filter({
    hasText: "Frontend Developer Intern",
  });
  await page.goto("/?cari=lumbung");
  await choose(page, "Peserta", "Mahasiswa aktif");
  await expect(page).toHaveURL("/?cari=lumbung&peserta=student");
  await expect(both).toHaveCount(1);
  await expect(studentOnly).toHaveCount(1);

  await page.goto("/?cari=lumbung&peserta=fresh_graduate");
  await expect(both).toHaveCount(1);
  await expect(studentOnly).toHaveCount(0);

  await both.getByRole("link").first().click();
  await expect(
    page.getByText("Mahasiswa aktif atau Fresh graduate"),
  ).toBeVisible();
});

test("Jabodetabek mencakup Depok", async ({ page }) => {
  await page.goto("/");
  await choose(page, "Kota", "Jabodetabek");
  await expect(cards(page).filter({ hasText: "Depok" })).not.toHaveCount(0);
  await expect(cards(page).filter({ hasText: "Bandung" })).toHaveCount(0);
});

test("hasil kosong bisa direset", async ({ page }) => {
  await page.goto("/?urut=tutup");
  await page.getByLabel("Cari posisi atau perusahaan").fill("tidak ada %_\\");
  await page.keyboard.press("Enter");
  await expect(results(page)).toContainText("0 hasil untuk “tidak ada %_\\”");
  await expect(
    page.getByRole("heading", { name: "Belum ada lowongan yang pas" }),
  ).toBeVisible();

  await page
    .getByRole("main")
    .getByRole("link", { name: "Reset semua" })
    .last()
    .click();
  await expect(page).toHaveURL("/?urut=tutup");
  await expect(cards(page)).toHaveCount(12);
  await expect(page.getByLabel("Cari posisi atau perusahaan")).toHaveValue("");
});

test("saringan bekerja tanpa JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/?mode=wfo");
  await page.getByLabel("Cari posisi atau perusahaan").fill("intern");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/?cari=intern&mode=wfo");
  await page.getByRole("switch", { name: "Tanpa LinkedIn" }).click();
  await expect(page).toHaveURL("/?cari=intern&mode=wfo&loker=sembunyi");
  await page.getByRole("button", { name: /^Mode kerja/ }).click();
  await page.getByRole("link", { name: "Reset Mode kerja" }).click();
  await expect(page).toHaveURL("/?cari=intern&loker=sembunyi");
  await context.close();
});

test("semua saringan bisa dipakai dengan keyboard", async ({ page }) => {
  await page.goto("/");
  const focusOn = async (name: RegExp) => {
    for (let step = 0; step < 60; step++) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      const label =
        (await focused.getAttribute("aria-label")) ??
        (await focused.textContent());
      if (name.test(label ?? "")) return;
    }
    throw new Error(`${name} tidak terjangkau dengan Tab`);
  };

  for (const [menu, option, param] of [
    [/^Posisi/, /^Software Engineer/, "posisi=software_engineer"],
    [/^Mode kerja/, /^Hybrid/, "mode=hybrid"],
    [/^Kota/, /^Jabodetabek/, "kota=Jabodetabek"],
    [/^Tayang/, /^30 hari/, "tayang=30"],
    [/^Lama magang/, /^4–6/, "lama=4-6"],
    [/^Peserta/, /^Fresh graduate/, "peserta=fresh_graduate"],
  ] as const) {
    // Sebelum JavaScript siap, spasi belum memilih apa pun
    await page.goto("/", { waitUntil: "networkidle" });
    await focusOn(menu);
    await page.keyboard.press("Enter");
    await focusOn(option);
    await page.keyboard.press("Space");
    await expect(page).toHaveURL(`/?${param}`);
    await page.keyboard.press("Escape");
    await expect(page.locator(":focus")).toHaveAccessibleName(menu);
  }

  await focusOn(/^Tanpa LinkedIn/);
  await page.keyboard.press("Space");
  await expect(page).toHaveURL("/?peserta=fresh_graduate&loker=sembunyi");
});

test("Tanpa LinkedIn hanya menyembunyikan yang dilamar lewat LinkedIn", async ({
  page,
}) => {
  const others = await db
    .select({ title: jobs.title })
    .from(jobs)
    .where(and(isOpen, ne(jobs.sourceName, "LinkedIn")));
  const boards = await db
    .select({ title: jobs.title })
    .from(jobs)
    .where(
      and(
        isOpen,
        eq(jobs.applyVia, "job_board"),
        eq(jobs.sourceName, "Glints"),
      ),
    );
  expect(boards.length).toBeGreaterThan(0);
  await page.goto("/");
  const all = Number.parseInt(await results(page).innerText(), 10);
  expect(all).toBeGreaterThan(others.length);
  await page.getByRole("switch", { name: "Tanpa LinkedIn" }).click();
  await expect(results(page)).toHaveText(`${others.length} hasil`);
  await page.goto(
    `/?cari=${encodeURIComponent(boards[0].title)}&loker=sembunyi`,
  );
  await expect(cards(page).filter({ hasText: boards[0].title })).toHaveCount(1);
  await page.getByRole("switch", { name: "Tanpa LinkedIn" }).click();
  await expect(page).not.toHaveURL(/loker/);
});

test("pilihan tanpa lowongan tidak tampil sampai lowongannya ada", async ({
  page,
}) => {
  const options = page.locator("#filter-posisi").getByRole("checkbox");
  await page.goto("/");
  await page.getByRole("button", { name: "Posisi" }).click();
  await expect(options).toHaveCount(11);
  await page.goto("/?cari=game");
  await page.getByRole("button", { name: "Posisi" }).click();
  await expect(options.first()).toBeVisible();
  expect(await options.count()).toBeLessThan(11);
  for (const option of await options.all()) {
    await expect(option).not.toHaveText(/\D0$/);
  }
  // Yang sedang dipilih tetap ada, supaya bisa dimatikan
  await page.goto("/?cari=game&posisi=cyber_security");
  await page.getByRole("button", { name: /^Posisi/ }).click();
  await expect(
    options.and(page.getByRole("checkbox", { checked: true })),
  ).toHaveText("Cyber Security0");
});

test("kolom cari punya satu garis fokus di kotak luarnya", async ({ page }) => {
  await page.goto("/");
  const input = page.getByLabel("Cari posisi atau perusahaan");
  const outlineOf = (selector: string) =>
    page
      .locator(selector)
      .evaluate((element) => getComputedStyle(element).outlineStyle);
  const box = "form:has([name=cari])";
  expect(await outlineOf(box)).toBe("none");
  await input.click();
  expect(await outlineOf("[name=cari]")).toBe("none");
  expect(await outlineOf(box)).toBe("solid");
});
