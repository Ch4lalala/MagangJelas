import { randomInt } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const email = `gerakan.${randomInt(1e9)}@example.com`;

const skeleton = ".fixed main, [data-loading]";

test.afterAll(async () => {
  await db.delete(users).where(eq(users.email, email));
});

const scaleWhilePressed = async (page: Page, name: string) => {
  await page.getByRole("link", { name }).hover();
  await page.mouse.down();
  await page.waitForTimeout(200);
  const scale = await page
    .getByRole("link", { name })
    .evaluate((link) => getComputedStyle(link).scale);
  await page.mouse.up();
  return scale;
};

const slideFrom = (page: Page) =>
  page
    .getByRole("main")
    .locator("ul:has(article)")
    .evaluate((list) => {
      const { animationName } = getComputedStyle(list);
      return animationName === "none"
        ? "none"
        : getComputedStyle(list).getPropertyValue("--slide-from");
    });

test("halaman berikutnya masuk dari kanan, dan tombol kembali dari kiri", async ({
  page,
}) => {
  await page.goto("/");
  expect(await slideFrom(page)).toBe("none");
  expect(await scaleWhilePressed(page, "Berikutnya")).toBe("0.97");
  await expect(page).toHaveURL("/?halaman=2");
  await expect.poll(() => slideFrom(page)).toBe("48px");
  await page.goBack();
  await expect.poll(() => slideFrom(page)).toBe("-48px");
});

test("jumlah hasil berjalan ke angka baru, tetapi pembaca layar langsung membaca angka akhirnya", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--transition-duration-count",
      "3s",
    ),
  );
  const shown = page.getByRole("status").locator(".count");
  const spoken = page.getByRole("status").locator(".sr-only");
  const value = () =>
    shown.evaluate((count) =>
      Number(getComputedStyle(count).getPropertyValue("--count")),
    );
  const before = Number(await spoken.textContent());
  expect(await value()).toBe(before);

  await page.getByRole("button", { name: "Posisi", exact: true }).click();
  await page.getByRole("checkbox", { name: /^Data/ }).click();
  await expect(spoken).not.toHaveText(String(before));
  const after = Number(await spoken.textContent());
  expect(await value()).toBeGreaterThan(after);
  await expect.poll(value).toBe(after);
});

test("tombol tambah memanjang tanpa mendorong isi lain", async ({
  page,
  context,
}) => {
  await signInAs(context, email);
  await page.goto("/profil");
  const button = page.getByRole("button", { name: "Tambah proyek" });
  const shown = button.locator("> span");
  const positions = () =>
    page
      .locator("main :is(h2, h3, button)")
      .evaluateAll((all) =>
        all.map((element) => element.getBoundingClientRect().toJSON()),
      );
  await button.scrollIntoViewIfNeeded();
  const before = await positions();
  expect((await shown.boundingBox())?.width).toBe(32);
  await button.hover();
  await expect
    .poll(async () => (await shown.boundingBox())?.width)
    .toBeGreaterThan(100);
  expect(await positions()).toEqual(before);
});

test("kerangka baru tampil setelah memuat 200 ms, dan tombol kembali memulihkan posisi gulir", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/lowongan/**", async (route) => {
    await held;
    await route.continue();
  });
  await page.clock.pauseAt(Date.now() + 60_000);

  const requested = page.waitForRequest("**/lowongan/**");
  await page.getByRole("article").last().getByRole("heading").click();
  await requested;
  const scrollY = () => page.evaluate(() => window.scrollY);
  const position = await scrollY();
  expect(position).toBeGreaterThan(0);
  await page.clock.runFor(150);
  await expect(page.locator(skeleton)).toHaveCount(0);
  await page.clock.runFor(100);
  await expect(page.locator(skeleton)).toBeVisible();

  // Klik di kerangka tidak boleh menekan halaman lama di baliknya
  const hidden = page.getByRole("article", { includeHidden: true }).last();
  const save = await hidden.locator("a[aria-label^=Simpan]").boundingBox();
  if (!save) throw new Error("Tombol simpan tidak ditemukan");
  await page.mouse.click(save.x + 10, save.y + 10);

  release();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(skeleton)).toHaveCount(0);
  await expect(page).toHaveURL(/\/lowongan\//);
  expect(await scrollY()).toBe(0);

  await page.clock.resume();
  await page.goBack();
  await expect.poll(scrollY).toBe(position);
});

test("semua gerakan mati saat pengguna meminta gerakan dikurangi", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll("*")].flatMap((element) =>
      [undefined, "::before", "::after"].flatMap((pseudo) => {
        const { transitionDuration, animationName } = getComputedStyle(
          element,
          pseudo,
        );
        return /[1-9]/.test(transitionDuration) || animationName !== "none"
          ? [element.outerHTML.slice(0, 80)]
          : [];
      }),
    ),
  );
  expect(moving).toEqual([]);
  expect(await scaleWhilePressed(page, "Berikutnya")).toBe("none");
});
