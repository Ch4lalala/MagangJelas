import { PgBoss } from "pg-boss";

const boss = new PgBoss(process.env.DATABASE_URL ?? "");
boss.on("error", console.error);

await boss.start();
console.log("Worker siap");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => boss.stop());
}
