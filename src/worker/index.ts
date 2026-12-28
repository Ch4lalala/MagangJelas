import { PgBoss } from "pg-boss";
import { db } from "../db/index.ts";
import { fetchJobs } from "./fetch-jobs.ts";

const FETCH_JOBS = "fetch-jobs";
const FOUR_HOURS = 4 * 60 * 60;

if (process.argv.includes("--sekarang")) {
  await fetchJobs();
  await db.$client.end();
} else {
  const boss = new PgBoss(process.env.DATABASE_URL ?? "");
  boss.on("error", console.error);

  await boss.start();
  await boss.createQueue(FETCH_JOBS, {
    policy: "exclusive",
    retryLimit: 0,
    expireInSeconds: FOUR_HOURS,
  });
  await boss.work(FETCH_JOBS, () => fetchJobs());
  await boss.schedule(FETCH_JOBS, "0 5 * * *", null, {
    tz: "Asia/Jakarta",
    missed: "once",
  });
  console.log("Worker siap");

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => boss.stop());
  }
}
