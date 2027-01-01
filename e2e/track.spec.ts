import { randomInt } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { type BrowserContext, expect, test } from "@playwright/test";
import { eq, like } from "drizzle-orm";
import { db } from "../src/db";
import { alerts, applications, sessions, users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const mark = `hitung.${randomInt(1e9)}`;
const job = "frontend-developer-intern-lumbung-kode";
const otherJob = "game-programmer-intern-nusa-piksel";
const title = "Frontend Developer Intern";

test.skip(
  !process.env.BETTER_AUTH_SECRET || !process.env.NEXT_PUBLIC_POSTHOG_TOKEN,
  "BETTER_AUTH_SECRET atau NEXT_PUBLIC_POSTHOG_TOKEN belum diisi",
);

// PostHog membuang kiriman dari browser yang mengaku otomatis
test.use({
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
});

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

type Sent = { event: string; properties: Record<string, unknown> };

async function listen(context: BrowserContext) {
  const sent: Sent[] = [];
  const raw: string[] = [];
  const urls: string[] = [];
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    Object.defineProperty(navigator, "userAgentData", { get: () => undefined });
  });
  await context.route(/posthog\.com/, async (route) => {
    const request = route.request();
    const body = request.postDataBuffer() ?? Buffer.from("");
    const text = (body[0] === 0x1f ? gunzipSync(body) : body).toString();
    urls.push(request.url());
    raw.push(text, JSON.stringify(await request.allHeaders()));
    sent.push(...JSON.parse(text).batch);
    await route.fulfill({ json: { status: 1 } });
  });
  await context.route(/\.example\//, (route) => route.fulfill({ body: "" }));
  return { sent, raw, urls, names: () => sent.map(({ event }) => event) };
}

test("yang dikirim hanya kejadian di daftar, tanpa data pribadi", async ({
  page,
  context,
}) => {
  test.setTimeout(45_000);
  const printer = await context.newPage();
  await printer.setContent(
    "<h2>Keahlian</h2><p>Git, Figma, Tailwind</p><h2>Pengalaman</h2><p>Magang Rahasia | Jan 2026 - Jun 2026</p>",
  );
  const buffer = await printer.pdf();
  await printer.close();
  const { sent, raw, urls, names } = await listen(context);
  const email = `${mark}.${randomInt(1e9)}@example.com`;
  const userId = await signInAs(context, email);
  await db.update(users).set({ name: "" }).where(eq(users.id, userId));

  await page.goto(
    `/masuk/selesai?simpan=${otherJob}&kembali=${encodeURIComponent(`/?cari=katasatu&utm_source=iklan&token=tokenpalsu`)}`,
  );
  await expect(page).toHaveURL(/\/masuk\/nama/);
  await page.getByLabel("Nama lengkap").fill("Budi");
  await page.getByRole("button", { name: "Mulai cari magang" }).click();
  await expect(page).toHaveURL(/cari=katasatu/);
  await expect.poll(names).toContain("akun baru");
  expect(names()).toContain("lowongan disimpan");
  expect(page.url()).not.toContain("#");

  await page.getByLabel("Cari posisi atau perusahaan").fill("katadua");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/cari=katadua/);
  await page.getByRole("link", { name: "Reset semua" }).first().click();
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Kota" }).click();
  await page.getByRole("checkbox", { name: /^Bandung/ }).click();
  await expect(page).toHaveURL(/kota=Bandung/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Buat alert" }).first().click();
  const alertPanel = page.getByRole("dialog", { name: "alert" });
  await alertPanel.getByLabel("Nama alert").fill("Alert rahasia");
  await alertPanel.getByRole("button", { name: "Buat alert" }).click();
  await expect(page.getByText("Alert sudah dibuat")).toBeVisible();

  await expect.poll(names).toContain("alert dibuat");
  await page.goto(`/lowongan/${job}?teks=asli&token=tokenpalsu#tokenpalsu`);
  await page.getByRole("link", { name: /^Lamar sekarang/ }).click();
  await page.getByRole("button", { name: "Sudah", exact: true }).click();
  await expect(page.getByText("Sudah melamar", { exact: true })).toBeVisible();

  await expect.poll(names).toContain("ditandai melamar");
  await db
    .update(applications)
    .set({ status: "interview" })
    .where(eq(applications.userId, userId));
  await page.goto("/lamaran");
  const choose = async (stage: string, choice: string) => {
    await page
      .getByRole("button", { name: `Status ${title}: ${stage}` })
      .click();
    await page.getByRole("button", { name: choice, exact: true }).click();
  };
  await choose("Interview", "Tes online");
  await choose("Tes online", "Tulis catatan");
  const note = page.getByRole("textbox", { name: `Catatan ${title}` });
  await note.fill("catatan rahasia");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(note).toHaveCount(0);

  await expect.poll(names).toContain("status lamaran diubah");
  await page.goto("/profil", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Isi dari CV" }).click();
  await page
    .getByLabel("Pilih file CV")
    .setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer });
  await expect(page.getByText("3 keahlian ditemukan")).toBeVisible();

  const [alert] = await db
    .select()
    .from(alerts)
    .where(eq(alerts.userId, userId));
  await expect.poll(names).toContain("scan CV selesai");
  await page.goto(`/matikan-alert/${alert.id}`);
  await expect
    .poll(() => sent.map(({ properties }) => properties.$pathname))
    .toContain("/matikan-alert/[id]");

  expect(new Set(names())).toEqual(
    new Set([
      "$pageview",
      "akun baru",
      "pencarian dipakai",
      "saringan dipakai",
      "lowongan dibuka",
      "Lamar sekarang ditekan",
      "lowongan disimpan",
      "ditandai melamar",
      "status lamaran diubah",
      "alert dibuat",
      "scan CV mulai",
      "scan CV selesai",
    ]),
  );
  const origin = new URL(page.url()).origin;
  for (const { event, properties } of sent) {
    const {
      $pathname,
      $current_url,
      saringan,
      lowongan,
      posisi,
      lewat,
      ...rest
    } = properties;
    const isSaved = event === "lowongan disimpan";
    const isJob =
      event === "lowongan dibuka" || event === "Lamar sekarang ditekan";
    expect($current_url, event).toBe(`${origin}${$pathname}`);
    expect({ saringan, lowongan, posisi, lewat }).toEqual({
      saringan: event === "saringan dipakai" ? "kota" : undefined,
      lowongan: isSaved ? otherJob : isJob ? job : undefined,
      posisi: isSaved ? "game" : isJob ? "software_engineer" : undefined,
      lewat: event === "Lamar sekarang ditekan" ? "web perusahaan" : undefined,
    });
    expect(rest).toEqual({
      token: process.env.NEXT_PUBLIC_POSTHOG_TOKEN,
      distinct_id: "$posthog_cookieless",
      $cookieless_mode: true,
      $process_person_profile: false,
      $raw_user_agent: expect.any(String),
      $host: new URL(origin).host,
    });
  }

  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.userId, userId));
  const all = [...raw, ...urls].join("\n").toLowerCase();
  for (const secret of [
    email,
    "budi",
    userId,
    session.token,
    alert.id,
    "katasatu",
    "katadua",
    "bandung",
    "rahasia",
    "tailwind",
    "tokenpalsu",
    "iklan",
    "utm_",
    "interview",
    "tes online",
    "online_test",
  ]) {
    expect(all, secret).not.toContain(secret.toLowerCase());
  }
  expect(new Set(urls.map((url) => new URL(url).origin))).toEqual(
    new Set(["https://eu.i.posthog.com"]),
  );
  expect(
    (await context.cookies()).filter(
      ({ name }) => !name.includes("better-auth"),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
});

test("halaman masuk, admin, dan akun admin tidak dicatat", async ({
  page,
  context,
}) => {
  const { sent } = await listen(context);
  for (const path of [
    "/masuk",
    "/masuk/cek-email",
    "/masuk/tautan-kedaluwarsa",
    "/admin",
    "/admin/laporan",
    "/tidak-ada",
  ]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }

  const userId = await signInAs(context, `${mark}.admin@example.com`);
  await db.update(users).set({ role: "admin" }).where(eq(users.id, userId));
  await page.goto(`/masuk/selesai?simpan=${job}&kembali=/?cari=admin`);
  await expect(page).toHaveURL("/?cari=admin");
  await page.goto(`/lowongan/${job}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /dari Tersimpan$/ }).click();
  await page.getByRole("button", { name: /^Simpan / }).click();
  // Lebih lama dari jeda kirim posthog-js
  await page.waitForTimeout(5000);
  expect(sent).toEqual([]);
});
