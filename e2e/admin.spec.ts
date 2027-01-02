import { createHmac, randomInt, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { eq, inArray, like } from "drizzle-orm";
import { db } from "../src/db";
import { addFoundJob, listLiveJobs } from "../src/db/intake";
import {
  accounts,
  companies,
  jobs,
  logos,
  reports,
  sessions,
  users,
} from "../src/db/schema";
import { dateInWib } from "../src/lib/wib";
import { signInAs } from "./sign-in";

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
const secret = process.env.BETTER_AUTH_SECRET ?? "";
const mark = `Uji ${randomInt(1_000_000)}`;
const tokens: string[] = [];

test.skip(
  !adminEmail || !secret,
  "ADMIN_EMAIL atau BETTER_AUTH_SECRET belum diisi di .env",
);

test.afterAll(async () => {
  const company = await db
    .select({ id: companies.id, logoPath: companies.logoPath })
    .from(companies)
    .where(like(companies.name, `${mark}%`));
  const ids = company.map(({ id }) => id);
  const jobIds = db
    .select({ id: jobs.id })
    .from(jobs)
    .where(inArray(jobs.companyId, ids));
  await db.delete(reports).where(inArray(reports.jobId, jobIds));
  await db.delete(jobs).where(inArray(jobs.companyId, ids));
  await db.delete(companies).where(inArray(companies.id, ids));
  await db.delete(logos).where(
    inArray(
      logos.path,
      company.flatMap(({ logoPath }) => logoPath ?? []),
    ),
  );
  await db.delete(sessions).where(inArray(sessions.token, tokens));
  await db.delete(users).where(like(users.email, "%@pelamar.example"));
});

// Login lewat email sudah diuji di login.spec.ts, jadi di sini sesinya dibuat langsung
async function signIn(page: Page) {
  const [user] = await db
    .insert(users)
    .values({ id: randomUUID(), name: "", email: adminEmail, role: "admin" })
    .onConflictDoUpdate({ target: users.email, set: { role: "admin" } })
    .returning();
  const token = randomUUID();
  tokens.push(token);
  await db.insert(sessions).values({
    id: randomUUID(),
    token,
    userId: user.id,
    expiresAt: new Date(Date.now() + 3_600_000),
  });
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  await page.context().addCookies([
    {
      name: "better-auth.session_token",
      value: encodeURIComponent(`${token}.${signature}`),
      domain: "localhost",
      path: "/",
      httpOnly: true,
    },
  ]);
}

const companyName = (name: string) => `${mark} ${name}`;
const addressOf = (name: string) =>
  `https://${companyName(name).toLowerCase().replaceAll(" ", "-")}.example/karier`;

async function insertJob(
  name: string,
  values: Partial<typeof jobs.$inferInsert> = {},
) {
  const [company] = await db
    .insert(companies)
    .values({ name: companyName(name) })
    .returning();
  const [job] = await db
    .insert(jobs)
    .values({
      companyId: company.id,
      slug: companyName(name).toLowerCase().replaceAll(" ", "-"),
      title: `Magang ${companyName(name)}`,
      roleGroups: ["software_engineer"],
      workMode: "wfo",
      city: "Depok",
      payMin: 2_000_000,
      payMax: 2_000_000,
      payCurrency: "IDR",
      payPeriod: "month",
      sourceLanguage: "id",
      sourceName: company.name,
      sourceUrl: addressOf(name),
      sourceJobId: randomUUID(),
      applyUrl: addressOf(name),
      applyVia: "company",
      publishedAt: new Date(),
      ...values,
    })
    .returning();
  return job;
}

const savedJob = async (id: number) =>
  (await db.select().from(jobs).where(eq(jobs.id, id)))[0];

const approve = (page: Page) =>
  page.getByRole("button", { name: "Setujui dan tampilkan" }).click();

async function fillJob(page: Page, name: string) {
  await page.goto("/admin/tambah");
  await page
    .getByLabel("Tautan halaman lowongan")
    .fill(addressOf(name).replace("https://", ""));
  await page.getByLabel("Perusahaan", { exact: true }).fill(companyName(name));
  await page.getByLabel("Posisi", { exact: true }).fill("Backend Intern");
  await page.getByRole("button", { name: /Kelompok posisi/ }).click();
  await page.getByLabel("Software Engineer").check();
  await page.keyboard.press("Escape");
  await page.getByLabel("Kota").fill("Depok");
  await page
    .getByRole("group", { name: "Mode kerja" })
    .getByText("Hybrid")
    .click();
  await page.getByLabel("Bayaran per bulan, dari").fill("2.500.000");
  await page.getByLabel("Lama magang").fill("3-6 bulan");
  await page.getByLabel("Tidak ada tanggal tutup").check();
  await page
    .getByRole("textbox", { name: "Tambah keahlian" })
    .or(page.getByRole("combobox", { name: "Tambah keahlian" }))
    .fill("Node.js");
  await page.keyboard.press("Enter");
  await page.getByLabel("Yang akan dikerjakan, poin 1").fill("Membuat API");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Menulis tes");
  await page.getByLabel("Syarat, poin 1").fill("Paham SQL");
  await page.getByLabel("peserta tidak membayar apa pun").check();
}

test("lowongan baru tampil di daftar hanya setelah disetujui", async ({
  page,
}) => {
  await signIn(page);
  await fillJob(page, "Awan");
  const card = page.getByRole("complementary").getByRole("article");
  await expect(card).toContainText("Backend Intern");
  await expect(card).toContainText("Node.js");
  await page.getByRole("button", { name: "Simpan ke Antrean" }).click();
  await expect(page).toHaveURL(/\/admin\?lowongan=\d+/);
  const id = Number(new URL(page.url()).searchParams.get("lowongan"));
  const job = await savedJob(id);
  expect(job).toMatchObject({
    status: "pending",
    sourceUrl: addressOf("Awan"),
    payMin: 2_500_000,
    durationMinMonths: 3,
    durationMaxMonths: 6,
    skills: ["Node.js"],
    description:
      "Yang akan kamu kerjakan\n- Membuat API\n- Menulis tes\n\nSyaratnya\n- Paham SQL",
  });

  const list = await page.context().newPage();
  await list.goto("/");
  await expect(list.getByText(companyName("Awan"))).toHaveCount(0);
  expect((await list.goto(`/lowongan/${job.slug}`))?.status()).toBe(404);

  await approve(page);
  await expect(page).toHaveURL("/admin");
  await list.goto("/");
  await expect(list.getByText(companyName("Awan"))).toBeVisible();
  expect((await list.goto(`/lowongan/${job.slug}`))?.status()).toBe(200);

  await page.goto("/admin/perusahaan");
  await expect(
    page.getByRole("row", { name: companyName("Awan") }),
  ).toContainText("1 tampil");

  await fillJob(page, "Awan");
  await page.getByRole("button", { name: "Simpan ke Antrean" }).click();
  await expect(page.getByText("sudah disetujui")).toBeVisible();
});

test("isian yang kurang atau berbahaya ditolak di server tanpa menghapus isinya", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/admin/tambah");
  await page.getByRole("button", { name: "Simpan ke Antrean" }).click();
  for (const text of [
    "Isi tautan halaman lowongannya.",
    "Isi nama perusahaannya.",
    "Isi nama posisinya.",
    "Pilih mode kerjanya.",
    "Isi bayarannya, atau centang di bawah.",
    "Isi tanggalnya, atau centang di bawah.",
    "Centang setelah kamu mengeceknya.",
  ]) {
    await expect(page.getByText(text)).toBeVisible();
  }
  await expect(page.getByLabel("Tautan halaman lowongan")).toBeFocused();

  await fillJob(page, "Bahaya");
  const source = page.getByLabel("Tautan halaman lowongan");
  await source.fill("");
  await page.getByRole("button", { name: "Simpan ke Antrean" }).click();
  await expect(page.getByText("Isi tautan halaman lowongannya.")).toBeVisible();
  for (const address of ["javascript:alert(1)", "ftp://a.com/x"]) {
    await source.fill(address);
    await page.getByRole("button", { name: "Simpan ke Antrean" }).click();
    await expect(page.getByText("Alamatnya belum benar")).toBeVisible();
    await expect(source).toHaveValue(address);
  }

  await source.fill("https://id.linkedin.com/jobs/view/1");
  await page.getByRole("button", { name: "Simpan ke Antrean" }).click();
  await expect(
    page.getByText("Pilih Aplikasi loker, Formulir, atau Email."),
  ).toBeVisible();
  await expect(page.getByLabel("Yang akan dikerjakan, poin 1")).toHaveValue(
    "Membuat API",
  );

  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Simpan ke Antrean" }).click();
  await expect(page.getByText("Periksa internetmu")).toBeVisible();
  await expect(source).toHaveValue("https://id.linkedin.com/jobs/view/1");
  expect(
    await db
      .select()
      .from(companies)
      .where(eq(companies.name, companyName("Bahaya"))),
  ).toEqual([]);
});

test("lowongan unpaid tidak bisa disetujui walaupun angka gajinya ada", async ({
  page,
}) => {
  const job = await insertJob("Unpaid", {
    title: `Non\u2011paid Intern ${companyName("Unpaid")}`,
  });
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await expect(page.getByText("Melanggar", { exact: true })).toBeVisible();
  await approve(page);
  await expect(
    page.getByText("Tidak bisa disetujui karena melanggar aturan A4"),
  ).toBeVisible();
  expect((await savedJob(job.id)).status).toBe("pending");

  await page.getByRole("button", { name: "Tolak dengan alasan" }).click();
  const dialog = page.getByRole("dialog", { name: "Tolak lowongan" });
  const reject = dialog.getByRole("button", { name: "Tolak lowongan" });
  await reject.click();
  await expect(dialog.getByText("Tulis alasannya dulu.")).toBeVisible();
  await dialog.getByLabel("Alasan").fill("   ");
  await reject.click();
  await expect(dialog.getByText("Tulis alasannya dulu.")).toBeVisible();
  expect((await savedJob(job.id)).status).toBe("pending");

  await dialog.getByLabel("Alasan").fill("Judulnya menyebut unpaid");
  await reject.click();
  await expect(page).toHaveURL("/admin");
  expect(await savedJob(job.id)).toMatchObject({
    status: "rejected",
    rejectReason: "Judulnya menyebut unpaid",
  });
});

test("biaya dan LinkedIn harus dipastikan sebelum disetujui", async ({
  page,
}) => {
  const job = await insertJob("LinkedIn", {
    title: `Deposit Platform Intern ${companyName("LinkedIn")}`,
    workMode: "unknown",
    sourceUrl: `https://id.linkedin.com/jobs/view/${randomInt(1e9)}`,
    applyVia: "job_board",
    foundVia: "linkedin",
  });
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await expect(page.getByText("Situs resminya tidak ditemukan.")).toBeVisible();

  const button = page.getByRole("button", { name: "Setujui dan tampilkan" });
  const isPaid = page.getByLabel("benar-benar dibayar");
  // Permintaan langsung ke server, seolah-olah tombolnya tidak mati
  const forceApproval = () =>
    page
      .locator("#review")
      .evaluate((form: HTMLFormElement) => form.requestSubmit());

  await expect(button).toBeDisabled();
  await isPaid.check();
  await expect(button).toBeEnabled();
  await isPaid.uncheck();
  await expect(button).toBeDisabled();
  await forceApproval();
  await expect(page.getByText("Cek dulu soal biayanya")).toBeVisible();
  await page.getByLabel("peserta tidak membayar apa pun").check();
  await forceApproval();
  await expect(page.getByText("Buka dulu halamannya")).toBeVisible();
  expect((await savedJob(job.id)).status).toBe("pending");
  await isPaid.check();
  await approve(page);
  await expect(page).toHaveURL("/admin");
  const saved = await savedJob(job.id);
  expect(saved).toMatchObject({ status: "published", workMode: "unknown" });
  expect(saved.verifiedByAdminAt).not.toBeNull();

  await page.goto(`/admin/lowongan/${job.id}`);
  await page
    .getByLabel("Penjelasan")
    .fill("Yang akan kamu kerjakan\n- Merapikan data transaksi");
  await page.getByLabel("peserta tidak membayar apa pun").check();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${job.id}`);
  await page.goto(`/lowongan/${job.slug}`);
  await expect(page.getByText("Merapikan data transaksi")).toBeVisible();
});

test("lowongan tanpa keahlian, logo, dan mode kerja tetap bisa disetujui", async ({
  page,
}) => {
  const job = await insertJob("Kosong", {
    workMode: "unknown",
    roleGroups: [],
    skills: [],
    payMin: null,
    payMax: null,
    description: "Kamu mendapat uang saku setiap bulan.",
  });
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await expect(page.getByText("Ada kata “uang saku”")).toBeVisible();
  await approve(page);
  await expect(page).toHaveURL("/admin");
  expect((await savedJob(job.id)).status).toBe("published");

  await page.goto(`/lowongan/${job.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(job.title);
  await expect(page.getByText("Keahlian yang dibutuhkan")).toHaveCount(0);
});

test("logo bisa diganti dari antrean", async ({ page }) => {
  const job = await insertJob("Ganti");
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  const replaceLogo = async (color: string) => {
    await page.getByRole("link", { name: "Ganti logo" }).click();
    await page.getByLabel(/^Logo/).setInputFiles({
      name: "logo.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="9" fill="${color}"/></svg>`,
      ),
    });
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page).toHaveURL(`/admin?lowongan=${job.id}`);
    const [{ logoPath }] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, job.companyId));
    // Alamatnya ikut isi gambarnya, jadi simpanan lama tidak pernah terpakai
    await expect(page.locator(`main img[src="${logoPath}"]`)).toBeVisible();
    return logoPath ?? "";
  };
  const first = await replaceLogo("#0a5");
  const second = await replaceLogo("#a05");
  expect(second).not.toBe(first);
  const image = await page.request.get(second);
  expect(image.headers()).toMatchObject({
    "cache-control": "public, max-age=31536000, immutable",
    "content-type": "image/webp",
    "x-content-type-options": "nosniff",
  });
});

test("isi lowongan LinkedIn tidak pernah tersimpan", async () => {
  const sourceJobId = String(randomInt(1e9));
  const outcome = await addFoundJob(
    {
      title: "Web Intern",
      company: { name: companyName("Isi"), websiteUrl: null, careersUrl: null },
      publishedOn: null,
      sourceUrl: `https://www.linkedin.com/jobs/view/${sourceJobId}`,
      sourceJobId,
      sourceLanguage: "en",
      description: "Terjemahan isi LinkedIn",
      descriptionOriginal: "Isi LinkedIn",
      evidence: { pay: "Uang saku Rp3.000.000 per bulan, tanya Rina Uji" },
    },
    [],
  );
  expect(outcome).toBe("added");
  const [saved] = await db
    .select()
    .from(jobs)
    .where(eq(jobs.sourceJobId, sourceJobId));
  expect(saved).toMatchObject({
    description: null,
    descriptionOriginal: null,
    evidence: { pay: "Rp3.000.000 per bulan" },
  });
});

for (const status of ["watched", "new"] as const) {
  test(`situs yang meniru nama perusahaan ${status} tidak menempel ke perusahaannya`, async ({
    page,
  }) => {
    const shown = await insertJob(`Tiru ${status}`, { status: "published" });
    await db
      .update(companies)
      .set({ status })
      .where(eq(companies.id, shown.companyId));
    const site = `penipu-${status}.example`;
    const sourceUrl = `https://${site}/${randomUUID()}`;
    await addFoundJob(
      {
        title: "Web Intern",
        company: {
          name: companyName(`Tiru ${status}`),
          websiteUrl: `https://${site}/`,
          careersUrl: `https://${site}/karier`,
        },
        publishedOn: null,
        sourceUrl,
        sourceJobId: sourceUrl,
        sourceLanguage: "id",
      },
      [],
    );

    const [original] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, shown.companyId));
    expect(original).toMatchObject({
      status,
      websiteUrl: null,
      careersUrl: null,
    });
    await page.goto(`/lowongan/${shown.slug}`);
    await expect(
      page.getByRole("heading", { name: shown.title }),
    ).toBeVisible();
    await expect(page.getByText("Buka situs perusahaan")).toHaveCount(0);

    const [found] = await db
      .select()
      .from(jobs)
      .where(eq(jobs.sourceJobId, sourceUrl));
    await signIn(page);
    await page.goto(`/admin?lowongan=${found.id}`);
    await expect(
      page.getByText(
        `Perusahaan baru, pastikan perusahaannya asli. Situsnya ${site}`,
      ),
    ).toBeVisible();
    await page.getByRole("button", { name: "Tolak dengan alasan" }).click();
    await expect(page.getByLabel("Perusahaannya mencurigakan")).toBeVisible();
  });
}

test("situs lain di layanan bersama tidak dianggap perusahaan pantauan", async ({
  page,
}) => {
  const trusted = await insertJob("Nusa", { status: "published" });
  await db
    .update(companies)
    .set({ status: "watched", websiteUrl: "https://asli.sewabersama.example/" })
    .where(eq(companies.id, trusted.companyId));
  await signIn(page);
  // Alamat "asli" mewakili layanan yang membedakan penggunanya lewat folder
  for (const site of ["peniru", "asli"]) {
    const sourceUrl = `https://${site}.sewabersama.example/${randomUUID()}`;
    await addFoundJob(
      {
        title: "Data Intern",
        company: {
          name: companyName(`Nusa Karier ${site}`),
          websiteUrl: `https://${site}.sewabersama.example/`,
          careersUrl: null,
        },
        publishedOn: null,
        sourceUrl,
        sourceJobId: sourceUrl,
        sourceLanguage: "id",
      },
      [],
    );
    const [found] = await db
      .select()
      .from(jobs)
      .where(eq(jobs.sourceJobId, sourceUrl));
    expect(found.companyId).not.toBe(trusted.companyId);
    await page.goto(`/admin?lowongan=${found.id}`);
    await expect(
      page.getByText(
        `Perusahaan baru, pastikan perusahaannya asli. Situsnya ${site}.sewabersama.example`,
      ),
    ).toBeVisible();
  }
});

test("situs resmi yang ketemu menggantikan lowongan LinkedIn-nya", async () => {
  const waiting = await insertJob("Resmi", {
    sourceUrl: "https://www.linkedin.com/jobs/view/1",
    applyVia: "job_board",
    needsOfficialSearch: true,
  });
  const sourceUrl = `https://resmi.example/${randomUUID()}`;
  await addFoundJob(
    {
      title: "Web Intern",
      company: {
        name: companyName("Resmi"),
        websiteUrl: "https://resmi.example/",
        careersUrl: null,
      },
      publishedOn: null,
      sourceUrl,
      sourceJobId: sourceUrl,
      sourceLanguage: "id",
      replaces: waiting.id,
    },
    [],
  );
  const rows = await db
    .select({ id: jobs.id, website: companies.websiteUrl })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(like(companies.name, `${companyName("Resmi")}%`));
  expect(rows).toEqual([{ id: waiting.id, website: "https://resmi.example/" }]);
});

test("bayaran dari LinkedIn dipakai kalau situs resminya tidak menulis angka", async () => {
  const pay = (payMin: number, quote: string) => ({
    payMin,
    payMax: payMin,
    payCurrency: "IDR",
    payPeriod: "month" as const,
    evidence: { pay: quote },
  });
  const linkedIn = pay(3_000_000, "IDR 3,000,000/mo, hubungi Rina Uji");
  const own = pay(1_000_000, "Uang saku Rp1.000.000 per bulan");
  const daily = { evidence: { pay: "Uang saku Rp100.000 per hari" } };
  const noPay = {
    payMin: null,
    payMax: null,
    payCurrency: null,
    payPeriod: null,
  };
  const filled = {
    payMin: 3_000_000,
    evidence: { pay: "LinkedIn: IDR 3,000,000/mo" },
  };
  for (const [label, official, isWaiting, expected] of [
    ["langsung", {}, false, filled],
    ["besoknya", {}, true, filled],
    [
      "angka sendiri",
      own,
      false,
      { payMin: 1_000_000, evidence: own.evidence },
    ],
    ["harian", daily, true, { payMin: null, evidence: daily.evidence }],
  ] as const) {
    const name = companyName(`Gaji ${label}`);
    const waiting = isWaiting
      ? await insertJob(`Gaji ${label}`, {
          ...linkedIn,
          sourceUrl: `https://www.linkedin.com/jobs/view/${randomInt(1e9)}`,
          applyVia: "job_board",
        })
      : null;
    const sourceUrl = `https://gaji.example/${randomUUID()}`;
    await addFoundJob(
      {
        title: "Web Intern",
        company: { name, websiteUrl: null, careersUrl: null },
        publishedOn: null,
        sourceUrl,
        sourceJobId: sourceUrl,
        sourceLanguage: "id",
        ...noPay,
        ...official,
        ...(waiting ? { replaces: waiting.id } : { linkedIn }),
      },
      [],
    );
    const [saved] = await db
      .select({ payMin: jobs.payMin, evidence: jobs.evidence })
      .from(jobs)
      .where(eq(jobs.sourceUrl, sourceUrl));
    expect(saved, label).toEqual(expected);
  }
});

test("situs resmi dari LinkedIn hanya digabung ke perusahaan baru yang namanya ada di alamatnya", async () => {
  for (const [status, isNameInSite] of [
    ["new", true],
    ["new", false],
    ["watched", true],
  ] as const) {
    const label = `Kembar ${status} ${isNameInSite}`;
    const name = companyName(label);
    const first = await insertJob(label, {
      sourceUrl: `https://www.linkedin.com/jobs/view/${randomInt(1e9)}`,
      applyVia: "job_board",
    });
    await db
      .update(companies)
      .set({ status })
      .where(eq(companies.id, first.companyId));
    const site = `kembar-${status}-${isNameInSite}.example`;
    const websiteUrl = `https://${site}/`;
    const sourceUrl = `${websiteUrl}${randomUUID()}`;
    await addFoundJob(
      {
        title: "Data Warehouse Intern",
        company: { name, websiteUrl, careersUrl: null, isNameInSite },
        publishedOn: null,
        sourceUrl,
        sourceJobId: sourceUrl,
        sourceLanguage: "id",
        foundVia: "linkedin",
      },
      [],
    );
    expect(
      await db
        .select({ name: companies.name, websiteUrl: companies.websiteUrl })
        .from(companies)
        .where(like(companies.name, `${name}%`))
        .orderBy(companies.id),
    ).toEqual(
      status === "new" && isNameInSite
        ? [{ name, websiteUrl }]
        : [
            { name, websiteUrl: null },
            { name: `${name} (${site})`, websiteUrl },
          ],
    );
  }
});

test("dua lowongan dari satu halaman tetap bisa diubah", async ({ page }) => {
  const job = await insertJob("Sehalaman");
  const { id: _, ...copy } = job;
  const [other] = await db
    .insert(jobs)
    .values({ ...copy, slug: `${job.slug}-2`, sourceJobId: randomUUID() })
    .returning();
  await signIn(page);
  const save = async (address: string) => {
    await page.goto(`/admin/lowongan/${other.id}`);
    await page.getByLabel("Kota").fill("Solo");
    await page.getByLabel("Tautan halaman lowongan").fill(address);
    await page.getByRole("button", { name: "Simpan perubahan" }).click();
  };
  await save(other.sourceUrl);
  await expect(page).toHaveURL(`/admin?lowongan=${other.id}`);
  expect((await savedJob(other.id)).city).toBe("Solo");

  const third = await insertJob("Halaman lain");
  await save(third.sourceUrl);
  await expect(page.getByText("masih menunggu di Antrean")).toBeVisible();
});

test("perusahaan baru yang mencurigakan diblokir beserta semua lowongannya", async ({
  page,
}) => {
  const job = await insertJob("Curiga", { foundVia: "web_search" });
  const { id: _, ...copy } = job;
  const other = await db
    .insert(jobs)
    .values({
      ...copy,
      slug: `${job.slug}-2`,
      sourceJobId: randomUUID(),
    })
    .returning();
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await expect(
    page.getByText("Perusahaan baru, pastikan perusahaannya asli"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tolak dengan alasan" }).click();
  const dialog = page.getByRole("dialog", { name: "Tolak lowongan" });
  await dialog.getByLabel("Alasan").fill("Alamatnya palsu");
  await dialog.getByLabel("Perusahaannya mencurigakan").check();
  await dialog.getByRole("button", { name: "Tolak lowongan" }).click();
  await expect(page).toHaveURL("/admin");

  for (const id of [job.id, other[0].id]) {
    expect((await savedJob(id)).status).toBe("rejected");
  }
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.id, job.companyId));
  expect(company.status).toBe("blocked");
});

test("lowongan yang hilang dari halaman aslinya menunggu keputusan admin", async ({
  page,
}) => {
  const missing = {
    status: "published",
    missingSince: new Date(),
  } as const;
  const open = await insertJob("Hilang Buka", missing);
  const closed = await insertJob("Hilang Tutup", missing);
  await signIn(page);
  await page.goto(`/admin?lowongan=${open.id}`);
  await expect(
    page
      .getByRole("link", { name: open.title })
      .getByText("Mungkin sudah tutup"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Masih buka" }).click();
  await expect(page).toHaveURL("/admin");
  expect(await savedJob(open.id)).toMatchObject({
    status: "published",
    missingSince: null,
  });

  await page.goto(`/admin?lowongan=${closed.id}`);
  await page.getByRole("button", { name: "Sudah tutup" }).click();
  await expect(page).toHaveURL("/admin");
  const answer = await page.request.get(`/lowongan/${closed.slug}`);
  expect(answer.status()).toBe(410);
});

test("lowongan yang menunggu bisa diubah, dan pilihannya tersimpan sendiri", async ({
  page,
}) => {
  const job = await insertJob("Ubah", {
    description: "Syaratnya\n- Paham SQL",
    closesAt: dateInWib(new Date()),
  });
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await page.getByRole("button", { name: /Kelompok posisi/ }).click();
  await page.getByLabel("Data").first().check();
  await expect
    .poll(async () => (await savedJob(job.id)).roleGroups.length)
    .toBe(2);
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Ubah isi" }).click();
  await page.getByLabel("Bayaran per bulan, dari").fill("3.000.000");
  await page.getByLabel("Penjelasan").fill("Syaratnya\n- Paham Python");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin?lowongan=${job.id}`);
  await expect(page.getByText("Paham Python")).toBeVisible();
  expect(await savedJob(job.id)).toMatchObject({
    status: "pending",
    payMin: 3_000_000,
    payMax: 3_000_000,
    description: "Syaratnya\n- Paham Python",
    closesAt: job.closesAt,
  });
});

test("alamat email dari admin dipakai di tombol lamar, di laptop dan HP", async ({
  page,
  browser,
}) => {
  const address = "hrd+magang@awan.example";
  const subject = "R&D #1 100% + QA? [Nama kamu]";
  await signIn(page);
  await fillJob(page, "Surel");
  await page.getByText("Email", { exact: true }).click();
  const subjectField = page.getByLabel("Subjek");
  await expect(subjectField).toHaveValue(
    "Lamaran Backend Intern - [Nama kamu]",
  );
  const save = page.getByRole("button", { name: "Simpan ke Antrean" });
  await subjectField.fill(" ");
  await save.click();
  await expect(page.getByText("Isi alamat emailnya.")).toBeVisible();
  await expect(page.getByText("Isi subjeknya.")).toBeVisible();
  await page.getByLabel("Kepada").fill("hrd@awan");
  await save.click();
  await expect(page.getByText("Contohnya hrd@perusahaan.com.")).toBeVisible();

  await page.getByLabel("Kepada").fill(address);
  await subjectField.fill(subject);
  await save.click();
  await expect(page).toHaveURL(/\/admin\?lowongan=\d+/);
  const id = Number(new URL(page.url()).searchParams.get("lowongan"));
  await expect(page.getByLabel("Kepada")).toHaveValue(address);
  await expect(page.getByText(/^Situs resmi/)).toBeVisible();
  await approve(page);
  await expect(page).toHaveURL("/admin");
  const { slug } = await savedJob(id);

  for (const isPhone of [false, true]) {
    const context = await browser.newContext({
      isMobile: isPhone,
      hasTouch: isPhone,
    });
    const visitor = await context.newPage();
    const jobPage = `/lowongan/${slug}`;
    expect(await (await visitor.request.get(jobPage)).text()).not.toContain(
      address,
    );
    await signInAs(context, `${randomUUID()}@pelamar.example`);
    await visitor.goto(jobPage);
    const apply = visitor.getByRole("link", { name: "Lamar lewat email" });
    const link = new URL((await apply.getAttribute("href")) ?? "");
    await expect(visitor.getByText(address)).toHaveCount(0);
    if (isPhone) {
      expect(link.href).toBe(
        `mailto:${address}?subject=${encodeURIComponent(subject)}`,
      );
      await expect(apply).not.toHaveAttribute("target");
    } else {
      expect(link.origin + link.pathname).toBe("https://mail.google.com/mail/");
      expect(Object.fromEntries(link.searchParams)).toEqual({
        view: "cm",
        fs: "1",
        to: address,
        su: subject,
      });
      expect(link.hash).toBe("");
      await expect(apply).toHaveAttribute("target", "_blank");
    }
    await context.close();
  }

  await page.goto(
    `/?cari=${encodeURIComponent(companyName("Surel"))}&loker=sembunyi`,
  );
  await expect(page.getByRole("article")).toHaveCount(1);

  await page.goto(`/admin/lowongan/${id}`);
  await expect(subjectField).toHaveValue(subject);
  await subjectField.fill("Magang - [Nama kamu]");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${id}`);
  expect((await savedJob(id)).applySubject).toBe("Magang - [Nama kamu]");

  await page.goto(`/admin/lowongan/${id}`);
  await page.getByText("Web perusahaan", { exact: true }).click();
  await expect(page.getByLabel("Kepada")).toBeHidden();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${id}`);
  expect(await savedJob(id)).toMatchObject({
    applyVia: "company",
    applyEmail: null,
    applySubject: null,
  });
  await page.goto(`/lowongan/${slug}`);
  await expect(
    page.getByRole("link", { name: "Lamar sekarang" }),
  ).toBeVisible();
});

test("tautan formulir dari admin dipakai di tombol lamar", async ({
  page,
  browser,
}) => {
  await signIn(page);
  await fillJob(page, "Formulir");
  await page.getByText("Formulir", { exact: true }).click();
  const address = page.getByLabel("Tautan formulir");
  const save = page.getByRole("button", { name: "Simpan ke Antrean" });
  await save.click();
  await expect(page.getByText("Isi tautan formulirnya.")).toBeVisible();
  await address.fill("javascript:alert(1)");
  await save.click();
  await expect(page.getByText("Contohnya forms.gle/abc123.")).toBeVisible();
  await address.fill("forms.gle/magang");
  await save.click();
  await expect(page).toHaveURL(/\/admin\?lowongan=\d+/);
  const id = Number(new URL(page.url()).searchParams.get("lowongan"));
  await expect(address).toHaveValue("https://forms.gle/magang");
  await address.fill("https://forms.gle/baru?a=1&b=2");
  await approve(page);
  await expect(page).toHaveURL("/admin");
  const { slug } = await savedJob(id);

  const context = await browser.newContext();
  await signInAs(context, `${randomUUID()}@pelamar.example`);
  const visitor = await context.newPage();
  await visitor.goto(`/lowongan/${slug}`);
  await expect(visitor.getByText("Lamar lewat formulir")).toBeVisible();
  const apply = visitor.getByRole("link", { name: "Lamar sekarang" });
  await expect(apply).toHaveAttribute("href", "https://forms.gle/baru?a=1&b=2");
  await expect(apply).toHaveAttribute("target", "_blank");
  await context.close();

  await page.goto(`/admin/lowongan/${id}`);
  await expect(address).toHaveValue("https://forms.gle/baru?a=1&b=2");
  await page.getByText("Web perusahaan", { exact: true }).click();
  await expect(address).toBeHidden();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${id}`);
  expect(await savedJob(id)).toMatchObject({
    applyVia: "company",
    applyUrl: addressOf("Formulir"),
  });
});

test("formulir di antrean tersimpan, dan tidak ditimpa worker", async ({
  page,
}) => {
  const linkedIn = `https://id.linkedin.com/jobs/view/${randomInt(1e9)}`;
  const job = await insertJob("Isian", {
    sourceUrl: linkedIn,
    applyUrl: linkedIn,
    applyVia: "job_board",
    sourceName: "LinkedIn",
  });
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await page.getByText("Formulir", { exact: true }).click();
  await page.getByLabel("Tautan formulir").fill("forms.gle/isian");
  await page.getByLabel("Tautan formulir").blur();
  const chosen = { applyVia: "form", applyUrl: "https://forms.gle/isian" };
  await expect
    .poll(async () => await savedJob(job.id))
    .toMatchObject({ ...chosen, sourceUrl: linkedIn, sourceName: "LinkedIn" });

  const sourceUrl = `https://isian.example/${randomUUID()}`;
  await addFoundJob(
    {
      title: "Web Intern",
      company: {
        name: companyName("Isian"),
        websiteUrl: "https://isian.example/",
        careersUrl: null,
      },
      publishedOn: null,
      sourceUrl,
      sourceJobId: sourceUrl,
      sourceLanguage: "id",
      replaces: job.id,
    },
    [],
  );
  expect(await savedJob(job.id)).toMatchObject({ ...chosen, sourceUrl });
});

test("email di antrean wajib lengkap, dan tidak ditimpa worker", async ({
  page,
}) => {
  const job = await insertJob("Antre", {
    sourceUrl: `https://id.linkedin.com/jobs/view/${randomInt(1e9)}`,
    applyVia: "job_board",
    workMode: "unknown",
  });
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await page.getByText("Email", { exact: true }).click();
  await expect(page.getByLabel("Subjek")).toHaveValue(
    `Lamaran ${job.title} - [Nama kamu]`,
  );
  await page.getByText("Hybrid", { exact: true }).click();
  await expect
    .poll(async () => await savedJob(job.id))
    .toMatchObject({ workMode: "hybrid", applyVia: "job_board" });
  await page.getByLabel("benar-benar dibayar").check();
  await approve(page);
  await expect(page.getByText("Isi alamat emailnya.")).toBeVisible();
  expect((await savedJob(job.id)).status).toBe("pending");

  await page.getByLabel("Kepada").fill("hrd@antre.example");
  await page.getByLabel("Kepada").blur();
  const chosen = {
    applyVia: "email",
    applyEmail: "hrd@antre.example",
    applySubject: `Lamaran ${job.title} - [Nama kamu]`,
  };
  await expect
    .poll(async () => await savedJob(job.id))
    .toMatchObject({ ...chosen, sourceName: "LinkedIn" });

  const sourceUrl = `https://antre.example/${randomUUID()}`;
  await addFoundJob(
    {
      title: "Web Intern",
      company: {
        name: companyName("Antre"),
        websiteUrl: "https://antre.example/",
        careersUrl: null,
      },
      publishedOn: null,
      sourceUrl,
      sourceJobId: sourceUrl,
      sourceLanguage: "id",
      replaces: job.id,
    },
    [],
  );
  const saved = await savedJob(job.id);
  expect(saved).toMatchObject({ ...chosen, sourceUrl });
  expect(await listLiveJobs(saved.companyId)).toMatchObject([{ id: job.id }]);
});

test("Enter di antrean hanya menyimpan, tidak menayangkan", async ({
  page,
}) => {
  const job = await insertJob("Enter");
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await page.getByRole("radio", { name: "Email" }).check({ force: true });
  await page.keyboard.press("Enter");
  await page.getByLabel("Kepada").fill("hrd@enter.example");
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await savedJob(job.id)).applyEmail)
    .toBe("hrd@enter.example");
  await page.getByLabel("Subjek").fill("Magang - [Nama kamu]");
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await savedJob(job.id)).applySubject)
    .toBe("Magang - [Nama kamu]");
  await expect(page).toHaveURL(`/admin?lowongan=${job.id}`);
  expect((await savedJob(job.id)).status).toBe("pending");

  await page.getByRole("button", { name: "Setujui dan tampilkan" }).focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await savedJob(job.id)).status)
    .toBe("published");
});

test("WFH Indonesia dan WFH global bisa dipilih di antrean", async ({
  page,
}) => {
  const job = await insertJob("Jarak jauh", { workMode: "unknown" });
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  const modes = page.getByRole("group", { name: "Mode kerja" });
  for (const [label, workMode] of [
    ["WFH global", "wfh_global"],
    ["WFH Indonesia", "wfh_id"],
  ]) {
    await modes.getByText(label).click();
    await expect
      .poll(async () => (await savedJob(job.id)).workMode)
      .toBe(workMode);
  }
  await approve(page);
  await expect
    .poll(async () => await savedJob(job.id))
    .toMatchObject({ status: "published", workMode: "wfh_id" });
});

test("peserta bisa dipilih di antrean dan diubah setelah tampil", async ({
  page,
}) => {
  const job = await insertJob("Peserta", { applicants: ["student"] });
  const applicants = async () => (await savedJob(job.id)).applicants;
  const student = page.getByLabel("Mahasiswa aktif");
  const freshGraduate = page.getByLabel("Fresh graduate");
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  await expect(student).toBeChecked();
  await freshGraduate.check();
  await expect.poll(applicants).toEqual(["student", "fresh_graduate"]);
  await approve(page);
  await expect
    .poll(async () => await savedJob(job.id))
    .toMatchObject({
      status: "published",
      applicants: ["student", "fresh_graduate"],
    });

  await page.goto(`/admin/lowongan/${job.id}`);
  await student.uncheck();
  await page.getByLabel("peserta tidak membayar apa pun").check();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${job.id}`);
  expect(await applicants()).toEqual(["fresh_graduate"]);
});

test("lowongan yang sudah tampil bisa diubah tanpa ditarik, dan alamatnya tetap", async ({
  page,
}) => {
  const checkedAt = new Date(Date.now() - 86_400_000);
  const job = await insertJob("Tampil", {
    status: "published",
    description: "Syaratnya\n- Paham SQL",
    lastCheckedAt: checkedAt,
  });
  await signIn(page);
  await page.goto(`/admin/tampil?lowongan=${job.id}`);
  await page.getByRole("link", { name: "Ubah isi" }).click();
  const title = page.getByLabel("Posisi", { exact: true });
  const save = page.getByRole("button", { name: "Simpan perubahan" });
  await page.getByLabel("Tidak ada tanggal tutup").check();

  await title.fill("Unpaid Intern");
  await save.click();
  await expect(page.getByText("melanggar aturan A4")).toBeVisible();

  await title.fill(`Data Intern ${companyName("Tampil")}`);
  await page.getByLabel("Penjelasan").fill("Syaratnya\n- Ada deposit");
  await save.click();
  await expect(page.getByText("Isinya menyebut biaya")).toBeVisible();

  await page.getByLabel("Penjelasan").fill("");
  await page
    .getByLabel("Tautan halaman lowongan")
    .fill("https://www.linkedin.com/jobs/view/1");
  await page.getByText("Aplikasi loker", { exact: true }).click();
  await page
    .getByLabel("Perusahaan", { exact: true })
    .fill(companyName("Batal"));
  await save.click();
  await expect(page.getByText("ke tautan LinkedIn lain")).toBeVisible();
  expect(await savedJob(job.id)).toEqual(job);
  expect(
    await db
      .select()
      .from(companies)
      .where(eq(companies.name, companyName("Batal"))),
  ).toEqual([]);

  await page.getByLabel("Tautan halaman lowongan").fill(job.sourceUrl);
  await page.getByText("Web perusahaan", { exact: true }).click();
  await page
    .getByLabel("Perusahaan", { exact: true })
    .fill(companyName("Pindah"));
  await page.getByLabel("Penjelasan").fill("Syaratnya\n- Ada deposit laptop");
  await page.getByLabel("peserta tidak membayar apa pun").check();
  await save.click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${job.id}`);
  expect(await savedJob(job.id)).toMatchObject({
    status: "published",
    title: `Data Intern ${companyName("Tampil")}`,
    slug: job.slug,
    publishedAt: job.publishedAt,
    lastCheckedAt: checkedAt,
  });
  await page.goto(`/lowongan/${job.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Data Intern",
  );
  await page.goto("/admin/perusahaan");
  await expect(
    page.getByRole("row", { name: companyName("Pindah") }),
  ).toContainText("1 tampil");
});

test("ubah isi tidak mengubah tanggal tayang yang tidak disentuh", async ({
  page,
}) => {
  const publishedAt = new Date(Date.now() - 12 * 86_400_000);
  const job = await insertJob("Tanggal", { status: "published", publishedAt });
  await signIn(page);
  const date = page.getByLabel("Tanggal tayang");
  const edit = async (city: string) => {
    await page.goto(`/admin/lowongan/${job.id}`);
    await page.getByLabel("Kota").fill(city);
    await page.getByLabel("Tidak ada tanggal tutup").check();
  };

  await edit("Bandung");
  await expect(date).toHaveValue(dateInWib(publishedAt));
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${job.id}`);
  expect(await savedJob(job.id)).toMatchObject({
    city: "Bandung",
    postedAt: null,
    publishedAt,
  });

  await edit("Solo");
  await date.fill("2026-12-01");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL(`/admin/tampil?lowongan=${job.id}`);
  expect((await savedJob(job.id)).postedAt).toEqual(
    new Date("2026-12-01T00:00:00+07:00"),
  );
});

test("form lama dari antrean ditolak setelah lowongannya disetujui", async ({
  page,
}) => {
  const job = await insertJob("Lama", {
    description: "Syaratnya\n- Membayar deposit laptop",
  });
  await signIn(page);
  await page.goto(`/admin/lowongan/${job.id}`);
  await page.getByLabel("Tidak ada tanggal tutup").check();
  await db.update(jobs).set({ status: "published" }).where(eq(jobs.id, job.id));
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByText("sudah diproses")).toBeVisible();
});

test("lowongan yang ditarik hilang dari web, lalu bisa ditampilkan lagi", async ({
  page,
}) => {
  const job = await insertJob("Tarik", { status: "published" });
  await signIn(page);
  await page.goto(`/admin/tampil?lowongan=${job.id}`);
  const oldTab = await page.context().newPage();
  await oldTab.goto(`/admin/tampil?lowongan=${job.id}`);
  const visitor = await page.context().newPage();

  await page.getByRole("button", { name: "Tarik dari web" }).click();
  await expect(page.getByText("Pengunjung tidak bisa")).toBeVisible();
  expect((await visitor.goto(`/lowongan/${job.slug}`))?.status()).toBe(404);
  await visitor.goto("/");
  await expect(visitor.getByText(job.title)).toHaveCount(0);

  await oldTab.getByRole("button", { name: "Tarik dari web" }).click();
  await expect(oldTab.getByText("sudah diproses")).toBeVisible();

  await page.getByRole("button", { name: "Tampilkan lagi" }).click();
  await expect(page.getByText("langsung terlihat pengunjung")).toBeVisible();
  expect((await visitor.goto(`/lowongan/${job.slug}`))?.status()).toBe(200);
});

test("tiga laporan menjadi satu baris, lalu lowongannya disembunyikan", async ({
  page,
}) => {
  const job = await insertJob("Laporan", { status: "published" });
  await db.insert(reports).values(
    (["asks_money", "asks_money", "other"] as const).map((reason, index) => ({
      jobId: job.id,
      reason,
      note: `${mark} catatan ${index + 1}`,
    })),
  );
  await signIn(page);
  await page.goto(`/admin/laporan?lowongan=${job.id}`);
  const row = page.getByRole("listitem").filter({ hasText: job.title });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("3 laporan.");
  await expect(page.getByText(`${mark} catatan`)).toHaveCount(3);

  const list = await page.context().newPage();
  await list.goto("/");
  await expect(list.getByText(job.title)).toBeVisible();

  await page.getByRole("button", { name: "Sembunyikan dulu" }).click();
  await expect(page.getByText("Sedang disembunyikan")).toBeVisible();
  await list.goto("/");
  await expect(list.getByText(job.title)).toHaveCount(0);
  await expect(row).toHaveCount(1);

  await page
    .getByRole("button", { name: "Abaikan dan tampilkan lagi" })
    .click();
  await expect(row).toHaveCount(0);
  await list.goto("/");
  await expect(list.getByText(job.title)).toBeVisible();

  await db.insert(reports).values({ jobId: job.id, reason: "other" });
  await page.goto(`/admin/laporan?lowongan=${job.id}`);
  await page.getByRole("button", { name: "Hapus dari web" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Hapus dari web" })
    .click();
  await expect(row).toHaveCount(0);
  expect((await savedJob(job.id)).status).toBe("removed");
  expect(
    (await db.select().from(reports).where(eq(reports.jobId, job.id))).every(
      ({ status, resolvedAt }) => status === "done" && resolvedAt,
    ),
  ).toBe(true);
});

test("laporan yang masuk setelah halamannya dibuka tidak ikut diabaikan", async ({
  page,
}) => {
  const job = await insertJob("Susulan", { status: "published" });
  await db.insert(reports).values({ jobId: job.id, reason: "closed" });
  await signIn(page);
  await page.goto(`/admin/laporan?lowongan=${job.id}`);
  await db.insert(reports).values({ jobId: job.id, reason: "asks_money" });

  await page.getByRole("button", { name: "Abaikan laporan" }).click();
  const row = page.getByRole("listitem").filter({ hasText: job.title });
  await expect(row).toContainText("1 laporan. Meminta uang dari pelamar");
  await expect
    .poll(async () =>
      (
        await db
          .select()
          .from(reports)
          .where(eq(reports.jobId, job.id))
          .orderBy(reports.id)
      ).map(({ status }) => status),
    )
    .toEqual(["done", "new"]);

  await page.goto(`/admin/laporan?lowongan=${job.id}`);
  await page.getByRole("button", { name: "Abaikan laporan" }).click();
  await expect(row).toHaveCount(0);
});

test("perusahaan disimpan dengan logo, dan berkas selain gambar ditolak", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/admin/perusahaan/tambah");
  await page.getByLabel("Nama").fill(companyName("Logo"));
  await page
    .getByLabel("Situs resmi", { exact: true })
    .fill("javascript:alert(1)");
  const logo = page.getByLabel(/^Logo/);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>';
  await logo.setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from(svg),
  });
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(
    page.getByText("Pakai gambar PNG, JPG, WebP, atau SVG"),
  ).toBeVisible();
  await expect(page.getByText("Alamatnya belum benar")).toBeVisible();

  await page.getByLabel("Situs resmi", { exact: true }).fill("uji.example");
  await logo.setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: await page.screenshot(),
  });
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page).toHaveURL("/admin/perusahaan");
  const [saved] = await db
    .select()
    .from(companies)
    .where(eq(companies.name, companyName("Logo")));
  expect(saved).toMatchObject({
    status: "watched",
    websiteUrl: "https://uji.example/",
  });
  const image = await page.request.get(saved.logoPath ?? "");
  expect(image.headers()).toMatchObject({
    "content-type": "image/webp",
    "x-content-type-options": "nosniff",
  });
});

test("tombol yang diklik sebelum halamannya siap tetap dikerjakan", async ({
  page,
}) => {
  const job = await insertJob("Cepat", { status: "published" });
  await db.insert(reports).values({ jobId: job.id, reason: "other" });
  await signIn(page);
  await page.route("**/*.js*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  const open = () =>
    page.goto(`/admin/laporan?lowongan=${job.id}`, { waitUntil: "commit" });
  await open();
  await page.getByRole("button", { name: "Sembunyikan dulu" }).click();
  await expect(page.getByText("Sedang disembunyikan")).toBeVisible();

  await open();
  await page.getByRole("button", { name: "Hapus dari web" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Hapus dari web" })
    .click();
  await expect
    .poll(async () => (await savedJob(job.id)).status)
    .toBe("removed");
});

test("pengguna dihitung per tanggal WIB menurut cara daftarnya, tanpa nama dan email", async ({
  page,
}) => {
  // Di WIB ketiganya sudah 5 Januari
  const createdAt = new Date("2020-01-04T17:30:00Z");
  const names = ["google", "surel", "disambungkan"];
  const [google, , linked] = await db
    .insert(users)
    .values(
      names.map((name) => ({
        id: randomUUID(),
        name: `${mark} ${name}`,
        email: `${randomUUID()}@pelamar.example`,
        createdAt,
      })),
    )
    .returning();
  await db.insert(accounts).values(
    [
      { userId: google.id, createdAt },
      { userId: linked.id, createdAt: new Date() },
    ].map((account) => ({
      ...account,
      id: randomUUID(),
      accountId: randomUUID(),
      providerId: "google",
    })),
  );
  await signIn(page);
  await page.goto("/admin");
  await page.getByRole("link", { name: "Pengguna" }).click();
  await expect(
    page.getByRole("row", { name: "5 Januari 2020" }).getByRole("cell"),
  ).toHaveText(["5 Januari 2020", "1", "2", "3"]);
  const html = await (await page.request.get("/admin/pengguna")).text();
  expect(html).toContain("5 Januari 2020");
  expect(html).not.toContain(mark);
  expect(html).not.toContain("@pelamar.example");
});

test("tanpa login semua halaman dan aksi admin menjawab 404, juga dengan cookie lama", async ({
  page,
  playwright,
  baseURL,
}) => {
  const job = await insertJob("Keluar");
  await signIn(page);
  await page.goto(`/admin?lowongan=${job.id}`);
  const cookie = (await page.context().cookies())
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");

  await page.context().setOffline(true);
  const attempt = page.waitForRequest((request) => request.method() === "POST");
  await approve(page);
  const request = await attempt;
  const headers = await request.allHeaders();
  const body = request.postDataBuffer() ?? undefined;
  await expect(page.getByText("Periksa internetmu")).toBeVisible();
  await page.context().setOffline(false);

  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL("/masuk");
  expect(
    await db
      .select()
      .from(sessions)
      .where(eq(sessions.token, tokens.at(-1) ?? "")),
  ).toEqual([]);
  expect((await page.goto("/admin"))?.status()).toBe(404);

  for (const extra of [{ cookie: "" }, { cookie }]) {
    const visitor = await playwright.request.newContext({ baseURL });
    for (const path of [
      "/admin",
      "/admin/tampil",
      "/admin/laporan",
      "/admin/tambah",
      "/admin/perusahaan",
      "/admin/perusahaan/tambah",
      "/admin/pengguna",
      `/admin/perusahaan/${job.companyId}`,
      `/admin/lowongan/${job.id}`,
    ]) {
      const answer = await visitor.get(path, { headers: extra });
      expect(answer.status(), path).toBe(404);
      expect(await answer.text()).not.toContain(job.title);
    }
    const answer = await visitor.post(`/admin?lowongan=${job.id}`, {
      headers: {
        "next-action": headers["next-action"],
        "content-type": headers["content-type"],
        origin: baseURL ?? "",
        ...extra,
      },
      data: body,
    });
    expect(answer.status()).toBe(404);
    await visitor.dispose();
  }
  expect((await savedJob(job.id)).status).toBe("pending");
});
