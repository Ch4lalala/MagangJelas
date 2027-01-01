import { randomInt } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { and, eq, gte, inArray, like } from "drizzle-orm";
import { db } from "../src/db";
import {
  jobs,
  loginAttempts,
  savedJobs,
  sessions,
  users,
  verifications,
} from "../src/db/schema";
import { signInAs } from "./sign-in";

const adminEmail = process.env.ADMIN_EMAIL ?? "";
const startedAt = new Date();
const newEmail = () => `mahasiswa.${randomInt(1e12)}@example.com`;

test.skip(!adminEmail, "ADMIN_EMAIL belum diisi di .env");

test.beforeEach(async ({ context }) => {
  await db.delete(loginAttempts);
  await context.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
  });
});

test.afterAll(async () => {
  const admin = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, adminEmail));
  await db
    .delete(sessions)
    .where(
      and(gte(sessions.createdAt, startedAt), inArray(sessions.userId, admin)),
    );
  await db.delete(verifications).where(gte(verifications.createdAt, startedAt));
  await db.delete(users).where(like(users.email, "mahasiswa.%@example.com"));
});

const emailFiles = async () =>
  (await readdir(".emails").catch(() => []))
    .filter((file) => file.endsWith(".txt"))
    .toSorted();

async function requestLink(page: Page, email: string) {
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Lanjut dengan email" }).click();
}

async function newestLink(send: () => Promise<unknown>) {
  const before = await emailFiles();
  await send();
  await expect.poll(emailFiles).toHaveLength(before.length + 1);

  const text = await readFile(`.emails/${(await emailFiles()).at(-1)}`, "utf8");
  return text.match(/https?:\S+/)?.[0] ?? "";
}

const receiveLink = (page: Page, email = adminEmail) =>
  newestLink(async () => {
    await requestLink(page, email);
    await expect(page).toHaveURL("/masuk/cek-email");
  });

test("admin masuk lewat tautan email yang hanya berlaku sekali", async ({
  page,
}) => {
  const link = await receiveLink(page);
  await page.goto(link);
  await expect(page).toHaveURL("/admin");
  await expect(
    page.getByRole("heading", { name: /lowongan.*menunggu/ }),
  ).toBeVisible();
  expect((await page.reload())?.status()).toBe(200);

  await page.context().clearCookies();
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "Tautan masuk sudah tidak berlaku" }),
  ).toBeVisible();
  expect((await page.goto("/admin"))?.status()).toBe(404);
});

test("tautan yang lewat 15 menit ditolak dan bisa diganti", async ({
  page,
}) => {
  const link = await receiveLink(page);
  const [saved] = await db
    .select()
    .from(verifications)
    .where(gte(verifications.createdAt, startedAt));
  const minutes = (saved.expiresAt.getTime() - Date.now()) / 60_000;
  expect(minutes).toBeGreaterThan(14);
  expect(minutes).toBeLessThanOrEqual(15);
  expect(link).not.toContain(saved.identifier.replace("magic-link:", ""));

  await db
    .update(verifications)
    .set({ expiresAt: new Date() })
    .where(eq(verifications.id, saved.id));
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "Tautan masuk sudah tidak berlaku" }),
  ).toBeVisible();
  expect((await page.request.get("/admin")).status()).toBe(404);

  const before = await emailFiles();
  await page.getByRole("button", { name: "Kirim tautan baru" }).click();
  await expect(page).toHaveURL("/masuk/cek-email");
  await expect.poll(emailFiles).toHaveLength(before.length + 1);
});

test("mahasiswa baru mengisi nama, keluar, lalu masuk ke akun yang sama", async ({
  page,
}) => {
  const email = newEmail();
  await page.goto(await receiveLink(page, email));
  await expect(page).toHaveURL("/masuk/nama");
  await page.getByLabel("Nama lengkap").fill("   ");
  await page.getByRole("button", { name: "Mulai cari magang" }).click();
  await expect(page.getByText("Tulis namamu dulu")).toBeVisible();
  await page.getByLabel("Nama lengkap").fill(" Budi   Santoso ");
  await page.getByRole("button", { name: "Mulai cari magang" }).click();
  await expect(page).toHaveURL("/");
  const menu = page.getByRole("banner");
  await expect(menu).toContainText("Budi Santoso");
  await expect(menu).toContainText(email);
  expect((await page.request.get("/admin")).status()).toBe(404);

  await menu.getByRole("link", { name: "Pengaturan" }).click();
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(
    menu.getByRole("link", { name: "Masuk atau daftar" }),
  ).toBeVisible();

  await page.goto(await receiveLink(page, email.toUpperCase()));
  await expect(page).toHaveURL("/");
  await expect(menu).toContainText("Budi Santoso");
  expect(await db.$count(users, eq(users.email, email))).toBe(1);
});

test("isi nama boleh dilewati, lalu diisi di Pengaturan", async ({ page }) => {
  const email = newEmail();
  const savedName = async () =>
    (await db.select().from(users).where(eq(users.email, email)))[0].name;
  const menu = page.getByRole("banner");
  await page.goto(await receiveLink(page, email));
  await expect(page).toHaveURL("/masuk/nama");
  await page.getByRole("link", { name: "Kembali ke lowongan" }).click();
  await expect(
    menu.getByText(email.split("@")[0], { exact: true }),
  ).toBeVisible();
  await expect(menu.getByText(email, { exact: true })).toBeVisible();
  expect(await savedName()).toBe("");

  // Akunnya dibuat lebih dari semenit lalu, jadi bukan akun baru lagi
  await db
    .update(users)
    .set({ createdAt: new Date(Date.now() - 120_000) })
    .where(eq(users.email, email));
  await page.context().clearCookies();
  await page.goto(await receiveLink(page, email));
  await expect(page).toHaveURL("/");

  await menu.getByRole("link", { name: "Pengaturan" }).click();
  await page.getByLabel("Nama lengkap").fill(" Budi   Santoso ");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(page.getByText("Namamu sudah tersimpan.")).toBeVisible();
  await expect(menu).toContainText("Budi Santoso");
  await expect(page.getByLabel("Nama lengkap")).toHaveValue("Budi Santoso");
  expect(await savedName()).toBe("Budi Santoso");
});

for (const javaScriptEnabled of [true, false]) {
  test(`simpan tanpa akun langsung tersimpan setelah masuk, JavaScript ${javaScriptEnabled ? "menyala" : "mati"}`, async ({
    browser,
  }) => {
    const email = newEmail();
    const page = await browser.newPage({
      javaScriptEnabled,
      extraHTTPHeaders: { "x-forwarded-for": `10.8.0.${randomInt(256)}` },
    });
    await page.goto("/?mode=wfo&urut=tutup");
    const save = page.getByRole("link", { name: /^Simpan / }).first();
    const title = (await save.getAttribute("aria-label"))?.slice(7) ?? "";
    await save.click();
    const form = javaScriptEnabled
      ? page.getByRole("dialog", { name: "Masuk untuk menyimpan" })
      : page.getByRole("main");
    if (javaScriptEnabled) {
      await expect(form).toContainText(title);
      await page.keyboard.press("Escape");
      await expect(form).toBeHidden();
      await expect(save).toBeFocused();
      await save.press("Enter");
    }
    const link = await newestLink(async () => {
      await form.getByLabel("Email").fill(email);
      await form.getByRole("button", { name: "Lanjut dengan email" }).click();
      await expect(page).toHaveURL(/\/masuk\/cek-email/);
    });
    await page.goto(link);
    await page.getByLabel("Nama lengkap").fill("Sari");
    await page.getByRole("button", { name: "Mulai cari magang" }).click();
    // Tanpa JavaScript, catatan untuk VisitTracker tetap menempel di alamatnya
    await expect(page).toHaveURL(
      javaScriptEnabled
        ? "/?mode=wfo&urut=tutup"
        : /\/\?mode=wfo&urut=tutup#baru=simpan,akun&lowongan=[a-z0-9-]+&posisi=[a-z_,]+$/,
    );
    await expect(
      page
        .getByRole("button", { name: `Hapus ${title} dari Tersimpan` })
        .first(),
    ).toBeVisible();

    const other = page.getByRole("button", { name: /^Simpan / }).first();
    const otherTitle = (await other.getAttribute("aria-label"))?.slice(7);
    await other.click();
    await expect(
      page
        .getByRole("button", { name: `Hapus ${otherTitle} dari Tersimpan` })
        .first(),
    ).toBeVisible();
    const [user] = await db.select().from(users).where(eq(users.email, email));
    expect(await db.$count(savedJobs, eq(savedJobs.userId, user.id))).toBe(2);

    await db.delete(sessions).where(eq(sessions.userId, user.id));
    await page
      .getByRole("button", { name: /^Simpan / })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Kamu perlu masuk lagi" }),
    ).toBeVisible();
    expect((await page.reload())?.status()).toBe(401);
    await page.getByRole("link", { name: "Masuk", exact: true }).click();
    await expect(page).toHaveURL(/\/masuk\?simpan=/);
    await page.close();
  });
}

test("sesi yang masih dipakai diperpanjang bersama cookie-nya", async ({
  page,
}) => {
  const email = newEmail();
  await page.goto(await receiveLink(page, email));
  await expect(page).toHaveURL("/masuk/nama");
  const daysLeft = async () => {
    const cookie = (await page.context().cookies()).find(({ name }) =>
      name.endsWith("session_token"),
    );
    return ((cookie?.expires ?? 0) - Date.now() / 1000) / 86_400;
  };
  const [user] = await db.select().from(users).where(eq(users.email, email));
  await db
    .update(sessions)
    .set({ expiresAt: new Date(Date.now() + 2 * 86_400_000) })
    .where(eq(sessions.userId, user.id));
  await page.context().addCookies(
    (await page.context().cookies()).map((cookie) => ({
      ...cookie,
      expires: Date.now() / 1000 + 2 * 86_400,
    })),
  );
  expect(await daysLeft()).toBeLessThan(3);
  await page.goto("/");
  expect(await daysLeft()).toBeGreaterThan(6);
});

test("tujuan setelah masuk tidak bisa dipakai situs lain", async ({ page }) => {
  await page.goto(await receiveLink(page));
  await expect(page).toHaveURL("/admin");
  const origin = new URL(page.url()).origin;
  for (const path of [
    "//jahat.example",
    "/\\jahat.example",
    "https://jahat.example",
    "/.//jahat.example",
  ]) {
    await page.goto(`/masuk/selesai?kembali=${encodeURIComponent(path)}`);
    expect(new URL(page.url()).origin).toBe(origin);
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, adminEmail));
  const [job] = await db
    .select({ id: jobs.id, slug: jobs.slug })
    .from(jobs)
    .where(eq(jobs.status, "published"))
    .limit(1);
  await db
    .update(sessions)
    .set({ createdAt: new Date(Date.now() - 120_000) })
    .where(eq(sessions.userId, user.id));
  await page.goto(`/masuk/selesai?simpan=${job.slug}`);
  expect(
    await db.$count(
      savedJobs,
      and(eq(savedJobs.userId, user.id), eq(savedJobs.jobId, job.id)),
    ),
  ).toBe(0);
});

test("jawaban Google yang datang dua kali tetap sampai ke tujuan", async ({
  page,
  context,
  baseURL,
}) => {
  const callback = "/api/auth/callback/google?code=uji&state=sudah-dipakai";
  await context.addCookies([
    {
      name: "login_query",
      value: encodeURIComponent("?kembali=/tersimpan"),
      url: baseURL,
    },
  ]);
  await page.goto(callback);
  await expect(page).toHaveURL(/\/masuk\?error=/);

  await signInAs(context, newEmail());
  await page.goto(callback);
  await expect(page).toHaveURL("/tersimpan");
});

test("kirim ulang menunggu 30 detik dan memberi tahu kalau internet putus", async ({
  page,
  context,
}) => {
  await page.clock.install();
  await requestLink(page, newEmail());
  const resend = page.getByRole("button", { name: "Kirim ulang" });
  await expect(resend).toBeDisabled();
  await page.clock.fastForward(30_000);
  await resend.click();
  await expect(page.getByText("tautan baru sudah dikirim")).toBeVisible();
  await expect(resend).toBeDisabled();

  await page.clock.fastForward(30_000);
  await context.setOffline(true);
  await resend.click();
  await expect(page.getByText("Belum terkirim")).toBeVisible();
  await expect(resend).toBeEnabled();
});

for (const limited of ["jaringan", "email"]) {
  test(`percobaan keenam dari satu ${limited} ditahan dengan kode 429`, async ({
    browser,
  }) => {
    const sameEmail = newEmail();
    const network = `10.9.${randomInt(256)}`;
    for (const [index, javaScriptEnabled] of [
      true,
      false,
      true,
      false,
      true,
      false,
    ].entries()) {
      const isNetwork = limited === "jaringan";
      const page = await browser.newPage({
        javaScriptEnabled,
        extraHTTPHeaders: {
          "x-forwarded-for": `${network}.${isNetwork ? 1 : index}`,
        },
      });
      await requestLink(page, isNetwork ? newEmail() : sameEmail);
      await expect(page).toHaveURL(
        index < 5 ? "/masuk/cek-email" : "/masuk/terlalu-sering",
      );
      if (index === 5) {
        await expect(page.getByText("Kode 429")).toBeVisible();
        expect((await page.reload())?.status()).toBe(429);
      }
      await page.close();
    }
  });
}

test("halaman admin menjawab 404 tanpa masuk", async ({ request }) => {
  for (const path of ["/admin", "/admin/laporan", "/en/admin"]) {
    expect((await request.get(path)).status()).toBe(404);
    expect((await request.post(path)).status()).toBe(404);
  }
});
