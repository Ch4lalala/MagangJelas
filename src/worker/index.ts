import { spawn } from "node:child_process";
import { once } from "node:events";
import { parseArgs } from "node:util";
import { lt, sql } from "drizzle-orm";
import { PgBoss } from "pg-boss";
import { db } from "../db/index.ts";
import { aiCost } from "../db/intake.ts";
import { alerts, applications, profileItems, savedJobs } from "../db/schema.ts";
import { sendEmail } from "../lib/email.ts";
import { logError } from "../lib/log-error.ts";
import { fetchJobs } from "./fetch-jobs.ts";
import { sendAlerts } from "./send-alerts.ts";

const FETCH_JOBS = "fetch-jobs";
const BACKUP = "backup";
const PURGE = "purge";
const SEND_ALERTS = "send-alerts";
const FOUR_HOURS = 4 * 60 * 60;
const MAX_INITIAL_LINKEDIN = 1000;

const { values: options } = parseArgs({
  options: {
    sekarang: { type: "boolean" },
    "isi-awal": { type: "boolean" },
    alert: { type: "boolean" },
    batas: {
      type: "string",
      // `npm run isi-awal --batas=50` tanpa `--` di tengah hanya sampai ke sini
      default: process.env.npm_config_batas ?? String(MAX_INITIAL_LINKEDIN),
    },
  },
});

async function fillInitially() {
  const limit = Number(options.batas);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_INITIAL_LINKEDIN) {
    throw new Error(
      `Isi --batas dengan angka 1 sampai ${MAX_INITIAL_LINKEDIN}`,
    );
  }
  const costBefore = await aiCost(true);
  await fetchJobs({}, limit);
  const cost = await aiCost(true);
  console.log(
    `Biaya AI: US$${(cost - costBefore).toFixed(4)}, total pengisian awal US$${cost.toFixed(4)}`,
  );
}

async function backUp() {
  try {
    const [code] = await once(
      spawn("deploy/backup.sh", { stdio: "inherit" }),
      "exit",
    );
    if (code === 0) return;
  } catch (error) {
    logError("Cadangan gagal dijalankan", error);
  }
  try {
    await sendEmail({
      to: process.env.ADMIN_EMAIL ?? "",
      subject: "Cadangan database MagangJelas gagal",
      text: "Cadangan hari ini tidak sampai ke Cloudflare R2. Cadangan yang lama tidak dihapus.\n\nPenyebabnya ada di log worker: docker compose logs worker",
    });
  } catch (error) {
    logError("Email tentang cadangan gagal dikirim", error);
  }
}

// Hitungan urungkan bisa berhenti lebih lama dari 10 detik, jadi diberi jeda satu jam
async function purge() {
  for (const table of [savedJobs, alerts, applications, profileItems]) {
    await db
      .delete(table)
      .where(lt(table.deletedAt, sql`now() - interval '1 hour'`));
  }
}

if (options.alert) {
  await sendAlerts();
  await db.$client.end();
} else if (options["isi-awal"] || options.sekarang) {
  await (options["isi-awal"] ? fillInitially() : fetchJobs());
  await db.$client.end();
} else {
  const boss = new PgBoss(process.env.DATABASE_URL ?? "");
  boss.on("error", (error) => logError("Antrean pekerjaan", error));

  await boss.start();
  for (const queue of [FETCH_JOBS, BACKUP, PURGE, SEND_ALERTS]) {
    await boss.createQueue(queue, {
      policy: "exclusive",
      retryLimit: 0,
      expireInSeconds: FOUR_HOURS,
    });
  }
  const daily = { tz: "Asia/Jakarta", missed: "once" } as const;

  await boss.work(BACKUP, backUp);
  if (process.env.R2_BUCKET) {
    await boss.schedule(BACKUP, "0 3 * * *", null, daily);
  } else {
    await boss.unschedule(BACKUP);
  }

  await boss.work(PURGE, purge);
  await boss.schedule(PURGE, "0 * * * *");

  // Sore, supaya lowongan yang disetujui admin hari itu langsung ikut
  await boss.work(SEND_ALERTS, sendAlerts);
  await boss.schedule(SEND_ALERTS, "0 17 * * *", null, daily);

  await boss.work(FETCH_JOBS, () => fetchJobs());
  if (process.env.SITE_LAUNCHED === "true") {
    await boss.schedule(FETCH_JOBS, "0 5 * * *", null, daily);
    console.log("Worker siap");
  } else {
    await boss.unschedule(FETCH_JOBS);
    console.log("Worker siap. SITE_LAUNCHED belum true, pencarian harian mati");
  }

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => boss.stop());
  }
}
