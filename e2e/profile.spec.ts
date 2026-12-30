import { randomInt } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { asc, eq, like } from "drizzle-orm";
import { db } from "../src/db";
import { profileItems, profiles, sessions, users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const mark = `profil.${randomInt(1e9)}`;

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

const signIn = (context: BrowserContext) =>
  signInAs(context, `${mark}.${randomInt(1e9)}@example.com`);

async function open(page: Page) {
  await page.goto("/profil", { waitUntil: "networkidle" });
}

const panel = (page: Page) => page.getByRole("dialog").first();
const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();
const save = (page: Page) =>
  panel(page).getByRole("button", { name: "Simpan", exact: true }).click();

// Isi yang sama juga ada di formulir ubah yang masih tertutup
const shown = (page: Page, text: string) =>
  page.getByRole("paragraph").filter({ hasText: text });

const itemsOf = (userId: string) =>
  db
    .select()
    .from(profileItems)
    .where(eq(profileItems.userId, userId))
    .orderBy(asc(profileItems.id));

const titles = async (userId: string, kind: "skill" | "language") =>
  (await itemsOf(userId))
    .filter((item) => item.kind === kind && !item.deletedAt)
    .map(({ title }) => title);

async function chooseMonth(
  page: Page,
  field: string,
  year: number,
  month: string,
) {
  await panel(page)
    .getByRole("button", { name: new RegExp(`^${field}`) })
    .click();
  const picker = page.getByRole("dialog", { name: field, exact: true });
  const shownYear = async () =>
    Number(await picker.getByRole("paragraph").textContent());
  while ((await shownYear()) !== year) {
    const isLater = (await shownYear()) > year;
    await picker
      .getByRole("button", {
        name: isLater ? "Tahun sebelumnya" : "Tahun berikutnya",
      })
      .click();
  }
  await picker.getByRole("button", { name: month, exact: true }).click();
}

const experience = (userId: string) => ({
  userId,
  kind: "experience" as const,
  title: "Asisten Praktikum",
  subtitle: "Universitas Rekaan",
  location: "Jakarta",
  startMonth: "2026-02-01",
  endMonth: "2026-06-01",
  bullets: ["Mendampingi mahasiswa"],
});

test("tanpa akun muncul ajakan masuk", async ({ page }) => {
  await page.goto("/profil");
  await expect(
    page.getByRole("heading", { name: "Masuk untuk mengisi profil" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Masuk atau daftar" }),
  ).toHaveAttribute("href", "/masuk?kembali=/profil");
});

test("semua bagian bisa diisi dan tetap ada setelah dimuat ulang", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await open(page);
  await expect(page.getByText("Belum diisi", { exact: true })).toHaveCount(6);

  await press(page, "Lengkapi kontak");
  await panel(page).getByLabel("Kota").fill("Jakarta Barat");
  await panel(page).getByLabel("Nomor HP").fill("0812 3456 7890");
  await panel(page).getByLabel("GitHub").fill("github.com/contoh-budi");
  await save(page);
  await expect(
    page.getByText("Jakarta Barat, GitHub, 0812 3456 7890. LinkedIn belum"),
  ).toBeVisible();

  await press(page, "Isi ringkasan");
  await panel(page).getByRole("textbox").fill("Mahasiswa semester 7.");
  await save(page);
  await expect(shown(page, "Mahasiswa semester 7.")).toBeVisible();

  await press(page, "Tambah posisi yang dicari");
  await press(page, "UI/UX");
  await expect(page.getByRole("button", { name: "Hapus UI/UX" })).toBeVisible();

  await press(page, "Tambah keahlian");
  // Penulisannya diseragamkan, jadi yang sama tidak tersimpan dua kali
  for (const skill of ["Reactjs", "Tenun digital", "react", "tenun Digital"]) {
    const response = page.waitForResponse(
      (answer) => answer.request().method() === "POST",
    );
    await page.getByLabel("Keahlian baru").fill(skill);
    await page.keyboard.press("Enter");
    await response;
    await expect(page.getByLabel("Keahlian baru")).toHaveValue("");
  }
  await expect(page.getByRole("button", { name: "Hapus React" })).toHaveCount(
    1,
  );
  expect(await titles(userId, "skill")).toEqual(["React", "tenun Digital"]);

  await press(page, "Tambah pendidikan");
  await panel(page).getByLabel("Kampus").fill("Universitas Rekaan");
  await panel(page).getByLabel("Jurusan").fill("S1 Informatika");
  await panel(page).getByLabel("Kota").fill("Jakarta");
  await panel(page).getByLabel("IPK").fill("3.60");
  await chooseMonth(page, "Mulai", 2023, "Sep");
  await panel(page).getByLabel("Saya masih kuliah di sini").check();
  await expect(
    panel(page).getByRole("button", { name: "Selesai Sekarang" }),
  ).toBeDisabled();
  await save(page);

  await press(page, "Tambah pengalaman kerja");
  await panel(page).getByLabel("Posisi").fill("Asisten Praktikum");
  await panel(page).getByLabel("Tempat").fill("Universitas Rekaan");
  await panel(page).getByLabel("Kota").fill("Jakarta");
  await chooseMonth(page, "Mulai", 2026, "Feb");
  await chooseMonth(page, "Selesai", 2026, "Jun");
  await panel(page).getByLabel("Penjelasan, poin 1").fill("Satu\n• Dua\nTiga");
  await expect(panel(page).getByLabel(/^Penjelasan, poin/)).toHaveCount(4);
  await save(page);

  await press(page, "Tambah proyek");
  await panel(page).getByLabel("Nama proyek").fill("Aplikasi Kasir");
  await chooseMonth(page, "Mulai", 2025, "Des");
  await chooseMonth(page, "Selesai", 2026, "Jan");
  await save(page);

  await press(page, "Tambah organisasi");
  await panel(page).getByLabel("Posisi").fill("Divisi Web");
  await panel(page).getByLabel("Organisasi", { exact: true }).fill("Himpunan");
  await panel(page).getByLabel("Kota").fill("Jakarta");
  await chooseMonth(page, "Mulai", 2026, "Jan");
  await chooseMonth(page, "Selesai", 2026, "Jan");
  await save(page);

  await page.getByRole("button", { name: "Tambah bahasa" }).click();
  await panel(page).getByLabel("Bahasa", { exact: true }).fill("Indonesia");
  await panel(page).getByLabel("Kemampuan").fill("Bahasa ibu");
  await panel(page).getByRole("button", { name: "Tambah bahasa" }).click();
  await page.keyboard.type("Inggris");
  await panel(page).getByLabel("Kemampuan").last().fill("Menengah");
  await save(page);
  await expect(page.getByText("Indonesia dan Inggris")).toBeVisible();

  await page.reload();
  for (const text of [
    "Mahasiswa semester 7.",
    "S1 Informatika, IPK 3,60, sejak Sep 2023",
    "Universitas Rekaan, Feb sampai Jun 2026",
    "Des 2025 sampai Jan 2026",
    "Himpunan, Jan 2026",
    "Bahasa ibu, Menengah",
  ]) {
    await expect(shown(page, text)).toBeVisible();
  }
  const [work] = (await itemsOf(userId)).filter(
    ({ kind }) => kind === "experience",
  );
  expect(work.bullets).toEqual(["Satu", "Dua", "Tiga"]);

  await page.goto("/pengaturan");
  await page
    .getByRole("button", { name: /Hapus akun/ })
    .first()
    .click();
  await expect(page.getByText("Profil dan isi CV")).toBeVisible();
});

test("isian yang salah ditolak di kolomnya tanpa menghilangkan yang lain", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await db.insert(profileItems).values(experience(userId));
  await open(page);

  await press(page, "Lengkapi kontak");
  await panel(page).getByLabel("Kota").fill("Depok");
  await panel(page).getByLabel("Email untuk CV").fill("bukan email");
  await panel(page).getByLabel("Nomor HP").fill("nomor");
  await panel(page).getByLabel("LinkedIn").fill("budi");
  await save(page);
  for (const label of ["Email untuk CV", "Nomor HP", "LinkedIn"]) {
    await expect(panel(page).getByLabel(label)).toHaveAccessibleDescription(
      /belum benar/,
    );
  }
  await expect(panel(page).getByLabel("Email untuk CV")).toBeFocused();
  await expect(panel(page).getByLabel("Kota")).toHaveValue("Depok");
  expect(await db.$count(profiles, eq(profiles.userId, userId))).toBe(0);
  await press(page, "Batal");
  await press(page, "Lengkapi kontak");
  await expect(panel(page).getByLabel("Kota")).toHaveValue("");
  await press(page, "Batal");

  await press(page, "Tambah pendidikan");
  await panel(page).getByLabel("IPK").fill("4,5");
  await save(page);
  for (const text of [
    "Isi nama kampusnya.",
    "Isi jurusannya.",
    "Isi kotanya.",
    "IPK dari 0 sampai 4. Contohnya 3,60.",
    "Isi bulan mulai.",
    "Isi bulan selesai, atau centang kalau masih berjalan.",
  ]) {
    await expect(panel(page).getByText(text)).toBeVisible();
  }
  await press(page, "Batal");

  await press(page, "Ubah Asisten Praktikum");
  await chooseMonth(page, "Mulai", 2026, "Agu");
  await save(page);
  await expect(
    panel(page).getByRole("button", { name: "Selesai Jun 2026" }),
  ).toHaveAccessibleDescription(
    "Bulan selesai tidak bisa lebih awal dari bulan mulai.",
  );
  await panel(page).getByRole("button", { name: "Selesai Jun 2026" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Selesai" })
      .getByRole("button", { name: "Jul", exact: true }),
  ).toBeDisabled();
  const [item] = await itemsOf(userId);
  expect(item.startMonth).toBe("2026-02-01");
});

test("setiap hapusan bisa diurungkan ke tempat semula", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await db.insert(profileItems).values([
    ...["Git", "React", "SQL"].map((title) => ({
      userId,
      kind: "skill" as const,
      title,
    })),
    { userId, kind: "summary", title: "Ringkasanku" },
    experience(userId),
    { userId, kind: "language", title: "Indonesia", subtitle: "Ibu" },
    { userId, kind: "language", title: "Inggris", subtitle: "Menengah" },
  ]);
  await open(page);

  const undo = (text: string) =>
    page
      .locator('[aria-live="polite"] > div')
      .filter({ hasText: text })
      .getByRole("button", { name: "Urungkan" })
      .click();

  await press(page, "Hapus Git");
  await expect(page.getByText("Git dihapus")).toBeVisible();
  await press(page, "Hapus React");
  await expect(page.getByText("React dihapus")).toBeVisible();
  expect(await titles(userId, "skill")).toEqual(["SQL"]);
  await undo("Git dihapus");
  await undo("React dihapus");
  await expect(
    page.getByRole("button", { name: /^Hapus (Git|React|SQL)$/ }),
  ).toHaveCount(3);
  expect(
    await page
      .getByRole("button", { name: /^Hapus (Git|React|SQL)$/ })
      .evaluateAll((all) => all.map((one) => one.ariaLabel)),
  ).toEqual(["Hapus Git", "Hapus React", "Hapus SQL"]);

  await press(page, "Hapus Ringkasan");
  await expect(shown(page, "Ringkasanku")).toBeHidden();
  await undo("Ringkasan dihapus");
  await expect(shown(page, "Ringkasanku")).toBeVisible();

  await press(page, "Ubah Asisten Praktikum");
  await press(page, "Hapus pengalaman ini");
  await expect(panel(page)).toBeHidden();
  await undo("Asisten Praktikum dihapus");
  await press(page, "Ubah Asisten Praktikum");
  await expect(panel(page).getByLabel("Penjelasan, poin 1")).toHaveValue(
    "Mendampingi mahasiswa",
  );
  await page.keyboard.press("Escape");

  await press(page, "Hapus Indonesia dan Inggris");
  await undo("Indonesia dan Inggris dihapus");
  await press(page, "Ubah bahasa");
  await press(page, "Hapus Inggris");
  await press(page, "Batal");
  expect(await titles(userId, "language")).toEqual(["Indonesia", "Inggris"]);
  await press(page, "Ubah bahasa");
  await press(page, "Hapus Inggris");
  await save(page);
  await undo("Inggris dihapus");
  await expect(page.getByText("Indonesia dan Inggris")).toBeVisible();
  await press(page, "Ubah bahasa");
  await press(page, "Hapus Indonesia");
  await press(page, "Hapus Inggris");
  await save(page);
  await undo("Indonesia dan Inggris dihapus");
  await expect(page.getByText("Indonesia dan Inggris")).toBeVisible();
  expect(await titles(userId, "language")).toEqual(["Indonesia", "Inggris"]);
});

test("panel menampilkan isi terbaru tanpa memuat ulang halaman", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await db.insert(profileItems).values([
    { userId, kind: "summary", title: "Ringkasanku" },
    { userId, kind: "language", title: "Indonesia", subtitle: "Ibu" },
  ]);
  await open(page);

  const languages = async () =>
    (await itemsOf(userId))
      .filter(({ kind, deletedAt }) => kind === "language" && !deletedAt)
      .map(({ title, subtitle }) => `${title}: ${subtitle}`);
  const names = () => panel(page).getByLabel("Bahasa", { exact: true });
  const levels = () => panel(page).getByLabel("Kemampuan");
  const addLanguage = async (name: string, level: string) => {
    await page.getByRole("button", { name: "Tambah bahasa" }).click();
    await expect(names()).toHaveValue("");
    await names().fill(name);
    await levels().fill(level);
    await save(page);
    await expect(panel(page)).toBeHidden();
  };

  await addLanguage("Inggris", "Menengah");
  await press(page, "Ubah bahasa");
  await expect(names()).toHaveCount(2);
  await expect(names().last()).toHaveValue("Inggris");
  await levels().last().fill("Lancar");
  await save(page);
  await expect(shown(page, "Ibu, Lancar")).toBeVisible();

  await addLanguage("Jepang", "Dasar");
  await expect(shown(page, "Ibu, Lancar, Dasar")).toBeVisible();
  expect(await languages()).toEqual([
    "Indonesia: Ibu",
    "Inggris: Lancar",
    "Jepang: Dasar",
  ]);

  await press(page, "Hapus Indonesia, Inggris, dan Jepang");
  await expect(shown(page, "Ibu, Lancar, Dasar")).toBeHidden();
  await addLanguage("Korea", "Dasar");
  await expect(shown(page, "Korea")).toBeVisible();
  expect(await languages()).toEqual(["Korea: Dasar"]);

  await press(page, "Hapus Ringkasan");
  await press(page, "Isi ringkasan");
  await expect(panel(page).getByRole("textbox")).toHaveValue("");
  await press(page, "Batal");

  // Dihapus dari tab lain saat panelnya terbuka
  await press(page, "Ubah bahasa");
  await db
    .update(profileItems)
    .set({ deletedAt: new Date() })
    .where(eq(profileItems.userId, userId));
  await save(page);
  await expect(panel(page).getByText(/^Belum tersimpan/)).toBeVisible();
  expect(await languages()).toEqual([]);
});

test("poin baru dan hapus bisa dipakai dengan keyboard", async ({
  page,
  context,
}) => {
  const userId = await signIn(context);
  await db.insert(profileItems).values(experience(userId));
  await open(page);

  const edit = page.getByRole("button", { name: "Ubah Asisten Praktikum" });
  await edit.press("Enter");
  const points = panel(page).getByLabel(/^Penjelasan, poin/);
  await points.first().press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Poin kedua");
  await points.first().press("End");
  await points.first().press("Enter");
  await expect(points).toHaveCount(4);
  await expect(points.nth(1)).toBeFocused();
  // Enter di poin yang masih kosong menghapusnya
  await page.keyboard.press("Enter");
  await expect(points).toHaveCount(3);
  await expect(points.nth(1)).toHaveValue("Poin kedua");

  // Esc menutup pilihan bulannya dulu, baru panelnya
  await panel(page)
    .getByRole("button", { name: /^Mulai/ })
    .press("Enter");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();

  await page.getByRole("button", { name: "Hapus Asisten Praktikum" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Urungkan" })).toBeFocused();
});

test("isi orang lain tidak bisa diubah atau dihapus", async ({
  page,
  context,
  browser,
}) => {
  const otherContext = await browser.newContext();
  const ownerId = await signIn(otherContext);
  await otherContext.close();
  const [item] = await db
    .insert(profileItems)
    .values(experience(ownerId))
    .returning();

  const userId = await signIn(context);
  const [own] = await db
    .insert(profileItems)
    .values({ ...experience(userId), title: "Punyaku" })
    .returning();
  await open(page);
  await expect(page.getByText("Asisten Praktikum")).toBeHidden();

  await page.route("/profil", (route) =>
    route.continue({
      postData: route
        .request()
        .postData()
        ?.replace(`\r\n${own.id}\r\n`, `\r\n${item.id}\r\n`),
    }),
  );
  await press(page, "Ubah Punyaku");
  await panel(page).getByLabel("Tempat").fill("Dicuri");
  await save(page);
  await expect(panel(page).getByText("Belum tersimpan.")).toBeVisible();
  await expect(panel(page).getByLabel("Tempat")).toHaveValue("Dicuri");
  await press(page, "Hapus pengalaman ini");
  await expect(page.getByText("Punyaku gagal dihapus")).toBeVisible();
  expect(
    await db.select().from(profileItems).where(eq(profileItems.id, item.id)),
  ).toEqual([item]);
});

test("gagal menyimpan tidak menghilangkan isian", async ({ page, context }) => {
  const userId = await signIn(context);
  await open(page);
  await press(page, "Isi ringkasan");
  await panel(page).getByRole("textbox").fill("Jangan hilang");
  await context.setOffline(true);
  await save(page);
  await expect(panel(page).getByText(/^Belum tersimpan/)).toBeVisible();
  await expect(panel(page).getByRole("textbox")).toHaveValue("Jangan hilang");
  await context.setOffline(false);
  // Klik di luar panel juga tidak membuang isinya
  await page.mouse.click(20, 300);
  await expect(panel(page).getByRole("textbox")).toHaveValue("Jangan hilang");

  await db.delete(sessions).where(eq(sessions.userId, userId));
  await save(page);
  await expect(page).toHaveURL(/\/masuk\/perlu-masuk-lagi\?kembali=/);
});
