import { randomInt } from "node:crypto";
import {
  type APIRequestContext,
  expect,
  type Page,
  type Request,
  test,
} from "@playwright/test";
import { eq, like } from "drizzle-orm";
import { db } from "../src/db";
import { markApplied } from "../src/db/applications";
import { saveJob } from "../src/db/saved-jobs";
import { alerts, applications, jobs, savedJobs, users } from "../src/db/schema";
import { signInAs } from "./sign-in";

const mark = `aman.${randomInt(1e9)}`;
const newEmail = () => `${mark}.${randomInt(1e9)}@example.com`;

test.skip(!process.env.BETTER_AUTH_SECRET, "BETTER_AUTH_SECRET belum diisi");

test.afterAll(async () => {
  await db.delete(users).where(like(users.email, `${mark}.%`));
});

const sentBy = async (page: Page, act: () => Promise<unknown>) => {
  const sent = page.waitForRequest((request) => request.method() === "POST");
  await act();
  return sent;
};

// Mengirim ulang permintaan yang sama, dengan isi yang bisa diganti
async function resend(
  api: APIRequestContext,
  request: Request,
  change = (body: string) => body,
) {
  const headers = await request.allHeaders();
  return api.post(request.url(), {
    headers: {
      "next-action": headers["next-action"],
      "content-type": headers["content-type"],
      origin: new URL(request.url()).origin,
      "x-forwarded-for": headers["x-forwarded-for"] ?? "",
    },
    data: change(request.postData() ?? ""),
  });
}

test("setiap halaman membawa header pengaman", async ({ request }) => {
  for (const path of ["/", "/masuk", "/tidak-ada", "/offline.html"]) {
    const headers = (await request.get(path)).headers();
    expect(headers, path).toMatchObject({
      "strict-transport-security": "max-age=86400",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "permissions-policy": expect.stringContaining("camera=()"),
      "content-security-policy": expect.stringContaining(
        "frame-ancestors 'none'",
      ),
    });
    expect(headers).not.toHaveProperty("x-powered-by");
  }
  const [one, other] = await Promise.all(
    ["/", "/"].map(async (path) => {
      const answer = await request.get(path);
      const policy = answer.headers()["content-security-policy-report-only"];
      const nonce = policy.match(/'nonce-([^']+)'/)?.[1] ?? "";
      const scripts = (await answer.text()).match(/<script[^>]*>/g) ?? [];
      expect(scripts.filter((tag) => !tag.includes(nonce))).toEqual([]);
      return nonce;
    }),
  );
  expect(one).not.toBe(other);
});

test("akun lain tidak bisa mengubah alert, catatan, dan Tersimpan", async ({
  page,
  context,
}) => {
  const jobRows = await db
    .select({ slug: jobs.slug })
    .from(jobs)
    .where(eq(jobs.status, "published"))
    .limit(2);
  const [saved, applied] = jobRows.map(({ slug }) => slug);
  const addRows = async (userId: string) => {
    await saveJob(userId, saved);
    await markApplied(userId, applied);
    const [alert] = await db
      .insert(alerts)
      .values({ userId, name: "Punyaku", filters: { posisi: ["game"] } })
      .returning();
    const [application] = await db
      .select()
      .from(applications)
      .where(eq(applications.userId, userId));
    return { alert, application };
  };
  const rowsOf = async (userId: string) => [
    await db.select().from(alerts).where(eq(alerts.userId, userId)),
    await db.select().from(applications).where(eq(applications.userId, userId)),
    await db.select().from(savedJobs).where(eq(savedJobs.userId, userId)),
  ];

  const otherId = await signInAs(context, newEmail());
  const other = await addRows(otherId);
  await context.clearCookies();
  const ownId = await signInAs(context, newEmail());
  const own = await addRows(ownId);
  const before = await rowsOf(otherId);

  await page.goto("/pengaturan");
  await expect(page.getByText(other.alert.id)).toHaveCount(0);
  const alertRequest = await sentBy(page, () =>
    page.getByRole("switch").click(),
  );
  for (const change of ["on", "off", "delete", "restore"]) {
    await resend(page.request, alertRequest, (body) =>
      body
        .replaceAll(own.alert.id, other.alert.id)
        .replace(/(change"\r\n\r\n)\w+/, `$1${change}`),
    );
  }
  // Kiriman yang sama ke alert sendiri berhasil, jadi penolakannya bukan karena rusak
  await resend(page.request, alertRequest, (body) =>
    body.replace(/(change"\r\n\r\n)\w+/, "$1delete"),
  );
  expect((await rowsOf(ownId))[0]).toMatchObject([
    { active: false, deletedAt: expect.any(Date) },
  ]);

  await page.goto("/lamaran");
  const statusRequest = await sentBy(page, async () => {
    await page.getByRole("button", { name: /^Status/ }).click();
    await page
      .getByRole("button", { name: "Hapus lamaran", exact: true })
      .click();
  });
  for (const change of ["note", "offer", "delete", "restore"]) {
    await resend(page.request, statusRequest, (body) =>
      body
        .replace(/(id"\r\n\r\n)\d+/, `$1${other.application.id}`)
        .replace(/(change"\r\n\r\n)\w+/, `$1${change}`),
    );
  }

  await resend(page.request, statusRequest, (body) =>
    body.replace(/(change"\r\n\r\n)\w+/, "$1restore"),
  );
  expect((await rowsOf(ownId))[1]).toMatchObject([{ deletedAt: null }]);

  await page.goto("/tersimpan");
  await page
    .getByRole("button", { name: /dari Tersimpan$/ })
    .first()
    .click();
  await expect
    .poll(async () => (await rowsOf(ownId))[2].every((row) => row.deletedAt))
    .toBe(true);
  expect(await rowsOf(otherId)).toEqual(before);
});

test("alert ke-21 dari satu jaringan dijawab 429", async ({
  page,
  context,
}) => {
  await signInAs(context, newEmail());
  await context.setExtraHTTPHeaders({
    "x-forwarded-for": `1.1.1.1, 10.7.${randomInt(256)}.${randomInt(256)}`,
  });
  await page.goto("/?alert=buat", { waitUntil: "networkidle" });
  const panel = page.getByRole("dialog", { name: "alert" });
  const request = await sentBy(page, () =>
    panel.getByRole("button", { name: "Buat alert" }).click(),
  );
  const statuses: number[] = [];
  for (let sent = 1; sent < 20; sent++) {
    statuses.push((await resend(page.request, request)).status());
  }
  expect(new Set(statuses)).toEqual(new Set([200]));

  await page.goto("/?alert=buat", { waitUntil: "networkidle" });
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  // Alertnya sudah ada, jadi yang dikirim kali ini penggantinya
  await panel.getByRole("button", { name: "Ganti alert" }).click();
  expect((await answer).status()).toBe(429);
  await expect(panel.getByText("Terlalu banyak alert")).toBeVisible();
});
