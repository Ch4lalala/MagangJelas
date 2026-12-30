import { randomInt } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { and, asc, eq, isNull, like } from "drizzle-orm";
import { db } from "../src/db";
import { profileItems, users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const mark = `cv.${randomInt(1e9)}`;

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

const signIn = (context: BrowserContext) =>
  signInAs(context, `${mark}.${randomInt(1e9)}@example.com`);

const cv = `
  <h1>Budi Rekaan</h1>
  <p>Jl. Melati No. 12, Kebon Jeruk 11530 | 0812-3456-7890 | budi@example.com</p>
  <h2>Pendidikan</h2>
  <p>Universitas Rekaan | Sep 2023 - Sekarang</p>
  <p>S1 Informatika</p>
  <h2>Pengalaman Kerja</h2>
  <p>Frontend Intern | Jan 2026 - Jun 2026</p>
  <p>PT Contoh, Jl. Sudirman No. 5 (0813 1111 2222)</p>
  <ul><li>Membuat halaman dengan ReactJS</li></ul>
  <p>Asisten Praktikum | Feb 2025 - Jun 2025</p>
  <p>Universitas Rekaan</p>
  <h2>Data Pribadi</h2>
  <p>Tempat, Tanggal Lahir: Bogor, 12 Mei 2003</p>
  <p>Perum Griya Asri Blok C2, Cibinong</p>
  <h2>Keahlian</h2>
  <p>Git, Figma, Tailwind</p>`;

async function pdfOf(page: Page, html: string) {
  const printer = await page.context().newPage();
  await printer.setContent(html);
  const buffer = await printer.pdf();
  await printer.close();
  return { name: "cv.pdf", mimeType: "application/pdf", buffer };
}

const itemsOf = (userId: string) =>
  db
    .select()
    .from(profileItems)
    .where(and(eq(profileItems.userId, userId), isNull(profileItems.deletedAt)))
    .orderBy(asc(profileItems.id));

const panel = (page: Page) => page.getByRole("dialog").first();
const press = (page: Page, name: string) =>
  panel(page).getByRole("button", { name, exact: true }).click();
const openPanel = (page: Page) =>
  page.getByRole("button", { name: "Isi dari CV" }).click();
const upload = (page: Page, file: Awaited<ReturnType<typeof pdfOf>>) =>
  panel(page).getByLabel("Pilih file CV").setInputFiles(file);

test("CV dibaca, diperiksa, baru disimpan tanpa nomor HP dan alamat", async ({
  page,
  context,
}) => {
  const file = await pdfOf(page, cv);
  const userId = await signIn(context);
  await db
    .insert(profileItems)
    .values({ userId, kind: "skill", title: "figma" });
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") sent.push(request.postData() ?? "");
  });
  await page.goto("/profil", { waitUntil: "networkidle" });

  await openPanel(page);
  await upload(page, file);
  await expect(panel(page).getByText("4 keahlian ditemukan")).toBeVisible();
  await expect(panel(page).getByLabel("Kampus")).toHaveValue(
    "Universitas Rekaan",
  );
  await expect(panel(page).getByLabel("Tempat").first()).toHaveValue(
    "PT Contoh",
  );
  await press(page, "Buang hasil ini");
  await expect(panel(page)).toBeHidden();
  expect(sent).toEqual([]);
  expect(await itemsOf(userId)).toHaveLength(1);

  await openPanel(page);
  await upload(page, file);
  await press(page, "Hapus Git");
  await press(page, "Tambah keahlian");
  await page.keyboard.type("nextjs");
  await page.keyboard.press("Enter");
  await expect(
    panel(page).getByRole("button", { name: "Hapus nextjs" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeVisible();
  await panel(page).getByLabel("Jurusan").fill("");
  await press(page, "Simpan profil");
  await expect(panel(page).getByLabel("Jurusan")).toHaveAccessibleDescription(
    "Isi jurusannya.",
  );
  expect(await itemsOf(userId)).toHaveLength(1);
  await panel(page).getByLabel("Jurusan").fill("S1 Teknik Informatika");
  await press(page, "Simpan profil");
  await expect(panel(page)).toBeHidden();

  await page.reload({ waitUntil: "networkidle" });
  for (const text of [
    "S1 Teknik Informatika, sejak Sep 2023",
    "PT Contoh, Jan sampai Jun 2026",
    "Universitas Rekaan, Feb sampai Jun 2025",
  ]) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  const items = await itemsOf(userId);
  expect(
    items.filter(({ kind }) => kind === "skill").map(({ title }) => title),
  ).toEqual(["figma", "React", "Tailwind CSS", "Next.js"]);

  await openPanel(page);
  await upload(page, file);
  await press(page, "Hapus Git");
  await panel(page).getByLabel("Jurusan").fill("s1 teknik informatika");
  await press(page, "Simpan profil");
  await expect(panel(page)).toBeHidden();
  expect(await itemsOf(userId)).toEqual(items);

  const everything = JSON.stringify(items) + sent.join("");
  for (const secret of [
    "0812",
    "0813",
    "Melati",
    "Sudirman",
    "11530",
    "2003",
    "Griya",
  ]) {
    expect(everything).not.toContain(secret);
  }
});

test("file yang tidak bisa dibaca dijelaskan, lalu file lain bisa dicoba", async ({
  page,
  context,
}) => {
  const file = await pdfOf(page, cv);
  const userId = await signIn(context);
  await page.goto("/profil", { waitUntil: "networkidle" });
  const drawing = await page.screenshot();
  const image = await pdfOf(
    page,
    `<img src="data:image/png;base64,${drawing.toString("base64")}">`,
  );

  await openPanel(page);
  for (const [name, buffer, message] of [
    ["gambar.pdf", image.buffer, /berupa gambar/],
    ["rusak.pdf", Buffer.from("%PDF-1.7\nbukan isi PDF"), /PDF ini rusak/],
    ["foto.png", drawing, /bukan PDF/],
    ["besar.pdf", Buffer.alloc(5 * 1024 * 1024 + 1), /lebih dari 5 MB/],
  ] as const) {
    await upload(page, { ...file, name, buffer });
    await expect(panel(page).getByRole("status")).toHaveText(message);
  }
  await upload(page, file);
  await expect(panel(page).getByText("4 keahlian ditemukan")).toBeVisible();
  await page.keyboard.press("Escape");

  await openPanel(page);
  await press(page, "Isi sendiri saja");
  await expect(panel(page)).toBeHidden();
  expect(await itemsOf(userId)).toEqual([]);
});
