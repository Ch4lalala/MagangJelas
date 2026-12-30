import { expect, test } from "@playwright/test";

test.use({ locale: "en-US" });

test("daftar terbaca tanpa JavaScript, dan halaman 2 punya alamat sendiri", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(12);
  const firstPage = await page.getByRole("article").allInnerTexts();

  await page.getByRole("link", { name: "Berikutnya" }).click();
  await expect(page).toHaveURL("/?halaman=2");
  await expect(page.getByRole("article")).toHaveCount(12);
  const secondPage = await page.getByRole("article").allInnerTexts();
  expect(secondPage.filter((card) => firstPage.includes(card))).toEqual([]);
  await context.close();
});

test("yang tutup hari ini tampil paling atas, yang tutup kemarin tidak ada", async ({
  page,
}) => {
  await page.goto("/?urut=tutup");
  await expect(page.getByRole("article").first()).toContainText(
    "Tutup hari ini",
  );

  for (const number of [1, 2, 3]) {
    await page.goto(`/?halaman=${number}`);
    await expect(page.getByRole("article").first()).toBeVisible();
    await expect(page.getByText("Business Intelligence Intern")).toHaveCount(0);
  }
});

test("urutan dipilih dari menunya dan kembali ke halaman 1", async ({
  page,
}) => {
  await page.goto("/?halaman=2");
  await page.getByRole("button", { name: "Urutkan Terbaru" }).click();
  await page.getByRole("link", { name: "Tanggal tutup" }).click();
  await expect(page).toHaveURL("/?urut=tutup");
  await expect(
    page.getByRole("button", { name: "Urutkan Tanggal tutup" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Terbaru" })).toBeHidden();
});

test("hanya ada bahasa Indonesia, juga untuk browser berbahasa Inggris", async ({
  page,
  request,
}) => {
  for (const path of [
    "/en",
    "/en?halaman=2",
    "/en/lowongan/frontend-developer-intern-lumbung-kode",
    "/en/masuk",
    "/id",
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }

  await page
    .context()
    .addCookies([
      { name: "NEXT_LOCALE", value: "en", domain: "localhost", path: "/" },
    ]);
  const response = await page.goto("/?bahasa=en");
  expect(response?.headers().link ?? "").not.toContain("hreflang");
  await expect(page).toHaveURL("/?bahasa=en");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("link", { name: "English" })).toHaveCount(0);
});
