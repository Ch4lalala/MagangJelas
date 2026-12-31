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
  <h2>Pengalaman Kerja</h2>
  <p>Frontend Intern | Jan 2026 - Jun 2026</p>
  <p>PT Contoh, Jl. Sudirman No. 5 (0813–1111–2222)</p>
  <ul><li>Membuat halaman dengan ReactJS</li></ul>
  <p>Karang Tengah 14, Wonosari, Gunungkidul</p>
  <p>Asisten Praktikum | Feb 2025 - Jun 2025</p>
  <p>Universitas Rekaan</p>
  <h2>Projects</h2>
  <p>Aplikasi Kasir | Mar 2025 - Mei 2025</p>
  <ul><li>Mencatat penjualan</li></ul>
  <h2>Leadership</h2>
  <p>Ketua Divisi Web | 2024</p>
  <p>Himpunan Rekaan</p>
  <h2>Languages</h2>
  <p>Indonesia (Bahasa ibu), Inggris (Menengah) | 0812-3456-7890</p>
  <h2>Certifications</h2>
  <p>Dasar Web, Kursus Rekaan, Agu 2025</p>
  <h2>Hobi</h2>
  <p>Bersepeda, hubungi 0812-3456-7890</p>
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

const panel = (page: Page) => page.locator("#cv");
const inner = (page: Page) => panel(page).locator("dialog[open]");
const press = (page: Page, name: string) =>
  panel(page)
    .getByRole("button", { name, exact: true })
    .and(panel(page).locator(":not(dialog dialog *)"))
    .click();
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
  for (const text of [
    "sejak Sep 2023",
    "PT Contoh, Jan sampai Jun 2026, 1 poin penjelasan",
    "Karang Tengah 14, Wonosari, Gunungkidul",
    "Himpunan Rekaan, di CV tertulis 2024 (tidak ikut disimpan)",
    "Kursus Rekaan, Agu 2025",
    "Bersepeda, hubungi",
    "Ringkasan tidak ditemukan. Kamu bisa mengisinya nanti di Profil.",
  ]) {
    await expect(panel(page).getByText(text, { exact: true })).toBeVisible();
  }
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
  await press(page, "Hapus Asisten Praktikum");
  await press(page, "Simpan profil");
  await expect(panel(page).getByRole("status").last()).toHaveText(
    "Ada isian yang perlu diperbaiki.",
  );
  await expect(
    panel(page).getByRole("button", { name: "Ubah Universitas Rekaan" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await inner(page).getByRole("button", { name: "Simpan" }).click();
  await expect(inner(page).getByLabel("Jurusan")).toHaveAccessibleDescription(
    "Isi jurusannya.",
  );
  await inner(page).getByLabel("Jurusan").fill("S1 Teknik Informatika");
  await inner(page).getByRole("button", { name: "Simpan" }).click();
  await expect(inner(page)).toBeHidden();
  await press(page, "Ubah Ketua Divisi Web");
  for (const label of ["Mulai", "Selesai"]) {
    await inner(page).getByRole("button", { name: label }).click();
    const picker = inner(page).getByRole("dialog", { name: label });
    while (!(await picker.getByText("2024", { exact: true }).isVisible())) {
      await picker.getByRole("button", { name: "Tahun sebelumnya" }).click();
    }
    await picker
      .getByRole("button", { name: label === "Mulai" ? "Jan" : "Des" })
      .click();
  }
  await inner(page).getByRole("button", { name: "Simpan" }).click();
  await expect(
    panel(page).getByText("Himpunan Rekaan, Jan sampai Des 2024"),
  ).toBeVisible();
  await press(page, "Tambah bahasa");
  await inner(page).getByLabel("Bahasa").fill("Jepang");
  await inner(page).getByLabel("Kemampuan").fill("Dasar");
  await inner(page).getByRole("button", { name: "Simpan" }).click();
  await expect(panel(page).getByText("Jepang")).toBeVisible();
  expect(sent).toEqual([]);
  expect(await itemsOf(userId)).toHaveLength(1);
  await press(page, "Simpan profil");
  await expect(panel(page)).toBeHidden();

  await page.reload({ waitUntil: "networkidle" });
  for (const text of [
    "S1 Teknik Informatika, sejak Sep 2023",
    "PT Contoh, Jan sampai Jun 2026",
    "Himpunan Rekaan, Jan sampai Des 2024",
    "Indonesia, Inggris, dan Jepang",
    "Kursus Rekaan, Agu 2025",
  ]) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  const items = await itemsOf(userId);
  expect(
    items.filter(({ kind }) => kind === "skill").map(({ title }) => title),
  ).toEqual(["figma", "Tailwind CSS", "React", "Next.js"]);
  expect(items.filter(({ kind }) => kind !== "skill")).toMatchObject([
    { kind: "education", title: "Universitas Rekaan" },
    { kind: "experience", bullets: ["Membuat halaman dengan ReactJS"] },
    { kind: "project", bullets: ["Mencatat penjualan"] },
    { kind: "organization", title: "Ketua Divisi Web" },
    { kind: "language", title: "Indonesia", subtitle: "Bahasa ibu" },
    { kind: "language", title: "Inggris", subtitle: "Menengah" },
    {
      kind: "custom",
      section: "Sertifikat",
      title: "Dasar Web",
      startMonth: "2025-08-01",
      endMonth: null,
    },
    { kind: "language", title: "Jepang" },
  ]);

  await openPanel(page);
  await upload(page, file);
  await press(page, "Hapus Git");
  await press(page, "Hapus Asisten Praktikum");
  await press(page, "Hapus Ketua Divisi Web");
  await press(page, "Ubah Universitas Rekaan");
  await inner(page).getByLabel("Jurusan").fill("s1 teknik informatika");
  await inner(page).getByRole("button", { name: "Simpan" }).click();
  await expect(inner(page)).toBeHidden();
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
    "Wonosari",
    "Bersepeda",
  ]) {
    expect(everything).not.toContain(secret);
  }
});

test("proyek tanpa bulan lengkap tersimpan, dan keahlian yang sama digabung", async ({
  page,
  context,
}) => {
  const file = await pdfOf(
    page,
    `<h2>Projects</h2>
    <p>Aplikasi Kasir | Agu 2025</p><ul><li>Mencatat penjualan</li></ul>
    <p>Peta Kampus</p><ul><li>Menunjukkan ruang kelas</li></ul>
    <p>Bot Jadwal | Jan 2026 - Present</p><ul><li>Mengirim pengingat</li></ul>
    <h2>Skills</h2>
    <p>Vue 3, Vue.js, Microsoft Azure, Azure, Bahasa Indonesia (Aktif)</p>`,
  );
  const userId = await signIn(context);
  await db.insert(profileItems).values({
    userId,
    kind: "project",
    title: "Peta Kampus",
    startMonth: "2024-02-01",
  });
  await page.goto("/profil", { waitUntil: "networkidle" });

  await openPanel(page);
  await upload(page, file);
  await expect(panel(page).getByText("2 keahlian ditemukan")).toBeVisible();
  for (const text of [
    "Agu 2025, 1 poin penjelasan",
    "1 poin penjelasan",
    "sejak Jan 2026, 1 poin penjelasan",
    "Aktif",
  ]) {
    await expect(panel(page).getByText(text, { exact: true })).toBeVisible();
  }
  await press(page, "Simpan profil");
  await expect(panel(page)).toBeHidden();

  // “Peta Kampus” sudah ada dengan bulannya, jadi tidak digandakan
  await expect(
    page.getByText(
      "Sudah ada di Profil, jadi tidak ditambahkan lagi: Peta Kampus.",
    ),
  ).toBeVisible();
  expect(await itemsOf(userId)).toMatchObject([
    { title: "Peta Kampus", startMonth: "2024-02-01" },
    { kind: "skill", title: "Vue.js" },
    { kind: "skill", title: "Azure" },
    {
      title: "Aplikasi Kasir",
      startMonth: "2025-08-01",
      endMonth: null,
      isCurrent: false,
    },
    { title: "Bot Jadwal", startMonth: "2026-01-01", isCurrent: true },
    { kind: "language", title: "Indonesia", subtitle: "Aktif" },
  ]);
});

test("isi yang namanya sama di satu CV tersimpan semua, dan scan ulang tidak menggandakan", async ({
  page,
  context,
}) => {
  const twice = (heading: string, name: string, place: string) =>
    `<h2>${heading}</h2>${["2023", "2024"]
      .map(
        (year) =>
          `<p><b>${name}</b> | ${year}</p>${place && `<p>${place}</p>`}<ul><li>Tugas tahun ${year}</li></ul>`,
      )
      .join("")}`;
  const file = await pdfOf(
    page,
    twice("Pengalaman Kerja", "IT Support Intern", "PT Contoh Rekaan") +
      twice("Organisasi", "Staf Divisi Acara", "Himpunan Rekaan") +
      `<h2>Proyek</h2>${[
        "Versi web untuk mahasiswa baru",
        "Versi ponsel untuk tamu kampus",
      ]
        .map((text) => `<p><b>Peta Kampus</b></p><ul><li>${text}</li></ul>`)
        .join("")}`,
  );
  const userId = await signIn(context);
  await db.insert(profileItems).values({
    userId,
    kind: "organization",
    title: "Staf Divisi Acara",
    subtitle: "Himpunan Rekaan",
    startMonth: "2023-01-01",
    endMonth: "2023-12-01",
  });
  await page.goto("/profil", { waitUntil: "networkidle" });
  const scan = async () => {
    await openPanel(page);
    await upload(page, file);
    await press(page, "Simpan profil");
    await expect(panel(page)).toBeHidden();
  };
  const message = page.getByText(/^Sudah ada di Profil/);

  await scan();
  await expect(message).toHaveText(
    "Sudah ada di Profil, jadi tidak ditambahkan lagi: Staf Divisi Acara (2023).",
  );
  const items = await itemsOf(userId);
  expect(items.map(({ title, bullets }) => [title, ...bullets])).toEqual([
    ["Staf Divisi Acara"],
    ["IT Support Intern", "Tugas tahun 2023"],
    ["IT Support Intern", "Tugas tahun 2024"],
    ["Staf Divisi Acara", "Tugas tahun 2024"],
    ["Peta Kampus", "Versi web untuk mahasiswa baru"],
    ["Peta Kampus", "Versi ponsel untuk tamu kampus"],
  ]);

  await db
    .update(profileItems)
    .set({ startMonth: "2024-02-01" })
    .where(eq(profileItems.id, items[2].id));
  await page.reload({ waitUntil: "networkidle" });
  await expect(message).toBeHidden();
  await scan();
  await expect(message).toContainText(
    "IT Support Intern (2023), IT Support Intern (2024),",
  );
  expect(await itemsOf(userId)).toHaveLength(items.length);
});

test("ringkasan yang sudah ada tidak ditimpa", async ({ page, context }) => {
  const file = await pdfOf(
    page,
    "<h2>Summary</h2><p>Ringkasan dari CV.</p><h2>Skills</h2><p>Git</p>",
  );
  const userId = await signIn(context);
  const [saved] = await db
    .insert(profileItems)
    .values({ userId, kind: "summary", title: "Ringkasan buatanku." })
    .returning();
  await page.goto("/profil", { waitUntil: "networkidle" });

  await openPanel(page);
  await upload(page, file);
  await expect(
    panel(page).getByText(/Ringkasan di CV tidak dipakai/),
  ).toBeVisible();
  await press(page, "Simpan profil");
  await expect(panel(page)).toBeHidden();
  expect(await itemsOf(userId)).toMatchObject([saved, { title: "Git" }]);

  await db
    .update(profileItems)
    .set({ deletedAt: new Date() })
    .where(eq(profileItems.id, saved.id));
  await page.reload({ waitUntil: "networkidle" });
  await openPanel(page);
  await upload(page, file);
  await press(page, "Simpan profil");
  await expect(panel(page)).toBeHidden();
  expect(await itemsOf(userId)).toMatchObject([
    { title: "Ringkasan dari CV." },
    { title: "Git" },
  ]);
});

test("bagian buatan sendiri bisa ditambah, diubah, dan dihapus di Profil", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await db.insert(profileItems).values({
    userId,
    kind: "custom",
    section: "Prestasi",
    title: "Juara 2 Lomba Rekaan",
  });
  await page.goto("/profil", { waitUntil: "networkidle" });
  const form = page.locator("dialog[open]");

  await page.getByRole("button", { name: "Tambah prestasi" }).click();
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(form.getByLabel("Judul")).toHaveAccessibleDescription(
    "Isi judulnya.",
  );
  await form.getByLabel("Judul").fill("Finalis Lomba Contoh");
  await form.getByLabel("Masih berlangsung").check();
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(form).toBeHidden();

  await page.getByRole("button", { name: "Ubah Juara 2 Lomba Rekaan" }).click();
  await form.getByLabel("Penyelenggara").fill("Festival Rekaan");
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(form).toBeHidden();
  await page
    .getByRole("button", { name: "Hapus Finalis Lomba Contoh" })
    .click();
  await expect(page.getByText("Finalis Lomba Contoh dihapus")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Festival Rekaan")).toBeVisible();
  expect(await itemsOf(userId)).toMatchObject([
    {
      section: "Prestasi",
      title: "Juara 2 Lomba Rekaan",
      subtitle: "Festival Rekaan",
      startMonth: null,
    },
  ]);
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

  const long = await pdfOf(
    page,
    '<p style="break-after: page">Git</p>'.repeat(11),
  );

  await openPanel(page);
  for (const [name, buffer, message] of [
    ["panjang.pdf", long.buffer, /lebih dari 10 halaman/],
    ["gambar.pdf", image.buffer, /berupa gambar/],
    ["rusak.pdf", Buffer.from("%PDF-1.7\nbukan isi PDF"), /PDF ini rusak/],
    ["foto.png", drawing, /bukan PDF/],
    ["besar.pdf", Buffer.alloc(5 * 1024 * 1024 + 1), /lebih dari 5 MB/],
  ] as const) {
    await upload(page, { ...file, name, buffer });
    await expect(panel(page).getByRole("status")).toHaveText(message);
  }
  // File yang tidak pernah sampai ke pembacanya meniru bacaan yang macet
  await page.clock.install();
  await page.evaluate(() => {
    const { postMessage } = Worker.prototype;
    Worker.prototype.postMessage = () => {
      Object.assign(Worker.prototype, { postMessage });
    };
  });
  await upload(page, file);
  await page.clock.fastForward(19_000);
  await expect(panel(page).getByText(/terlalu lama/)).toHaveCount(0);
  await page.clock.fastForward(1_000);
  await expect(panel(page).getByRole("status")).toHaveText(/terlalu lama/);
  await upload(page, file);
  await expect(panel(page).getByText("4 keahlian ditemukan")).toBeVisible();
  await page.keyboard.press("Escape");

  await openPanel(page);
  await press(page, "Isi sendiri saja");
  await expect(panel(page)).toBeHidden();
  expect(await itemsOf(userId)).toEqual([]);
});
