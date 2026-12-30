import { expect, test } from "@playwright/test";

const brokenPaths = [
  "/tidak-ada",
  "/lowongan/tidak-ada",
  "/lowongan/%E0%A4%A",
  "/lowongan/%00",
  "/admin",
];

test("alamat yang salah menampilkan halaman 404 dengan jalan kembali", async ({
  page,
}) => {
  for (const path of brokenPaths) {
    expect((await page.goto(path))?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Halaman ini tidak ada",
    );
    await expect(page).toHaveTitle("Halaman ini tidak ada | MagangJelas");
    await expect(page.getByRole("banner"), path).toHaveCount(1);
    await expect(page.getByRole("contentinfo"), path).toHaveCount(1);
  }
  await page.getByRole("link", { name: "Lihat lowongan" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("article")).toHaveCount(12);
});

test("aturan lowongan dan privasi dibuka dari kaki halaman", async ({
  page,
}) => {
  await page.goto("/");
  for (const [link, title] of [
    ["Aturan lowongan", "Aturan lowongan"],
    ["Privasi", "Kebijakan privasi"],
  ]) {
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: link })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page).toHaveTitle(`${title} | MagangJelas`);
    await expect(
      page.getByRole("link", { name: "magangjelas@gmail.com" }),
    ).toHaveAttribute("href", "mailto:magangjelas@gmail.com");
  }
});

test("internet terputus menampilkan halaman sendiri, lalu pulih di alamat yang sama", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();

  await context.setOffline(true);
  // setOffline selesai sebelum service worker benar-benar ikut terputus
  await expect
    .poll(() =>
      context.serviceWorkers()[0].evaluate(() =>
        fetch("/sw.js", { cache: "no-store" }).then(
          () => "tersambung",
          () => "terputus",
        ),
      ),
    )
    .toBe("terputus");
  await page.goto("/privasi");
  await expect(page.getByRole("heading")).toHaveText("Internetmu terputus");

  await context.setOffline(false);
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page).toHaveURL("/privasi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Kebijakan privasi",
  );
});

test("sitemap hanya berisi halaman yang bisa dibuka, dan robots menunjuk ke sana", async ({
  request,
}) => {
  expect(await (await request.get("/robots.txt")).text()).toMatch(
    /Disallow: \/\?\n\nSitemap: http\S+\/sitemap\.xml/,
  );

  const sitemap = await (await request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map(
    ([, address]) => new URL(address).pathname,
  );
  expect(paths).toContain("/lowongan/frontend-developer-intern-lumbung-kode");
  expect(paths).not.toContain(
    "/lowongan/business-intelligence-intern-rimba-data",
  );
  for (const path of paths) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test("detail lowongan punya judul dan deskripsi sendiri, tanpa data JobPosting", async ({
  page,
}) => {
  await page.goto("/lowongan/frontend-developer-intern-lumbung-kode");
  await expect(page).toHaveTitle(
    "Frontend Developer Intern di Lumbung Kode | MagangJelas",
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /^Magang di Lumbung Kode\. Bandung, WFH Indonesia\. 3 bulan, Rp2,5 juta\/bulan\. Tutup \d+ \S+ \d{4}$/,
  );
  expect(await page.content()).not.toContain("JobPosting");
});
