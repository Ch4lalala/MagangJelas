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
  await page.getByRole("link", { name: "Bayaran" }).click();
  await expect(page).toHaveURL("/?urut=bayaran");
  await expect(
    page.getByRole("button", { name: "Urutkan Bayaran" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Tanggal tutup" })).toBeHidden();
});

test("ganti bahasa tetap di halaman yang sama dan diingat", async ({
  page,
}) => {
  await page.goto("/?urut=tutup&halaman=2");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/en?urut=tutup&halaman=2");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "IT internships",
  );
  await page.goto("/?halaman=2");
  await expect(page).toHaveURL("/en?halaman=2");

  await page.getByRole("link", { name: "Bahasa Indonesia" }).click();
  await expect(page).toHaveURL("/?halaman=2");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
});

test("tautan bahasa bekerja di tab baru dan tanpa JavaScript", async ({
  browser,
}) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled });
    const page = await context.newPage();

    for (const [link, path, lang] of [
      ["English", "/en", "en"],
      ["Bahasa Indonesia", "/", "id"],
    ]) {
      await page.goto("/?halaman=2");
      const [newTab] = await Promise.all([
        context.waitForEvent("page"),
        page.getByRole("link", { name: link }).click({ button: "middle" }),
      ]);
      await expect(newTab).toHaveURL(`${path}?halaman=2`);
      await expect(newTab.locator("html")).toHaveAttribute("lang", lang);
      await newTab.goto("/");
      await expect(newTab.locator("html")).toHaveAttribute("lang", lang);
    }
    await context.close();
  }
});

test("membuka dan menjelajahi /en tanpa memilih tidak mengubah bahasa", async ({
  browser,
}) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled });
    const page = await context.newPage();
    await page.goto("/en");
    await page.getByRole("link", { name: "Bahasa Indonesia" }).click();
    await expect(page).toHaveURL("/");

    await page.goto("/en");
    await page.reload();
    await page.getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL("/en?halaman=2");
    await page.reload();

    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "id");
    await context.close();
  }
});
