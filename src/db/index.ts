import { DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

// Next dan Better Auth menulis galat apa adanya ke log. Drizzle menempelkan
// nilai kuerinya di sana, misalnya token login admin, jadi nilainya dibuang.
Object.defineProperty(DrizzleQueryError.prototype, "params", {
  configurable: true,
  set(this: DrizzleQueryError) {
    this.message = `Failed query: ${this.query}`;
  },
});

export const db = drizzle(process.env.DATABASE_URL ?? "", {
  casing: "snake_case",
});
