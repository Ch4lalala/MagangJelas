import { randomInt } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { like } from "drizzle-orm";
import { db } from "../src/db";
import { profileItems, users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const mark = `cocok.${randomInt(1e9)}`;

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

const email = () => `${mark}.${randomInt(1e9)}@example.com`;
const invite = (page: Page) => page.getByText("Isi keahlianmu dulu, yuk");
const titles = (page: Page) =>
  page.getByRole("article").getByRole("heading").allInnerTexts();

test("urutannya sama dengan hitungan tangan, dan yang tidak cocok tetap ada di bawah", async ({
  page,
  context,
}) => {
  const userId = await signInAs(context, email());
  // Data lama bisa ditulis dengan ejaan lain
  await db.insert(profileItems).values([
    ...["python", "PyTorch", "Pandas", "Postgres"].map((title) => ({
      userId,
      kind: "skill" as const,
      title,
    })),
    { userId, kind: "skill", title: "Figma", deletedAt: new Date() },
  ]);

  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Urutkan Paling cocok" }),
  ).toBeVisible();
  await expect(invite(page)).toHaveCount(0);
  const [first, second, third, ...rest] = await titles(page);
  // Python, PyTorch, Pandas
  expect(first).toBe("Machine Learning Engineer Intern");
  // Python dan PostgreSQL
  expect(second).toBe("Data Engineer Intern");
  // Python dan PyTorch
  expect(third).toContain("Computer Vision Research Intern");
  // Masing-masing satu yang cocok
  expect(rest).toEqual(
    expect.arrayContaining([
      "Data Analyst Intern",
      "Backend Developer Intern",
      "Penetration Tester Intern",
    ]),
  );
  await expect(
    page.getByRole("article").first().getByRole("listitem"),
  ).toHaveText([
    "Python (ada di profilmu)",
    "PyTorch (ada di profilmu)",
    "+1 lagi",
  ]);

  const all = [first, second, third, ...rest];
  for (const number of [2, 3]) {
    await page.goto(`/?halaman=${number}`);
    all.push(...(await titles(page)));
  }
  expect(all.indexOf("UI/UX Designer Intern")).toBeGreaterThan(
    all.indexOf("Internal Tools Developer Intern"),
  );

  await page.getByRole("button", { name: "Urutkan Paling cocok" }).click();
  await page.getByRole("link", { name: "Terbaru" }).click();
  await expect(page).toHaveURL("/?urut=terbaru");
  await expect(page.getByRole("status")).toContainText(String(all.length));
  await page.getByRole("button", { name: "Urutkan Terbaru" }).click();
  await page.getByRole("link", { name: "Paling cocok" }).click();
  await expect(page).toHaveURL("/");
});

test("akun baru diajak mengisi keahlian, dan ajakannya bisa ditutup", async ({
  page,
  context,
}) => {
  await signInAs(context, email());
  await page.goto("/?urut=cocok");
  await expect(invite(page)).toBeVisible();
  await page.getByRole("button", { name: "Urutkan Terbaru" }).click();
  await expect(page.getByRole("link", { name: "Tanggal tutup" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Paling cocok" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Tutup ajakan" }).click();
  await expect(invite(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(invite(page)).toHaveCount(0);
});

test("tamu tidak melihat Paling cocok maupun ajakannya", async ({ page }) => {
  await page.goto("/?urut=cocok");
  await expect(
    page.getByRole("button", { name: "Urutkan Terbaru" }),
  ).toBeVisible();
  await expect(invite(page)).toHaveCount(0);
});
