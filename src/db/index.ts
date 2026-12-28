import { DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { DatabaseError } from "pg";
import { logError } from "../lib/log-error.ts";

// PostgreSQL mengutip isi yang ditolaknya di pesan dan rinciannya
function dropValues(cause: unknown) {
  if (!(cause instanceof DatabaseError)) return;
  cause.message = "Ditolak PostgreSQL";
  cause.stack = cause.message;
  for (const field of ["detail", "hint", "where", "internalQuery"] as const) {
    cause[field] = undefined;
  }
}

// Next dan Better Auth menulis galat apa adanya ke log. Drizzle menempelkan
// nilai kuerinya di sana, misalnya token login admin, jadi nilainya dibuang.
Object.defineProperties(DrizzleQueryError.prototype, {
  params: {
    configurable: true,
    set(this: DrizzleQueryError) {
      this.message = `Failed query: ${this.query}`;
    },
  },
  cause: {
    configurable: true,
    set(this: DrizzleQueryError, cause: unknown) {
      dropValues(cause);
      Object.defineProperty(this, "cause", {
        configurable: true,
        writable: true,
        value: cause,
      });
    },
  },
});

export const db = drizzle(process.env.DATABASE_URL ?? "", {
  casing: "snake_case",
});

// Tanpa ini, database yang dimulai ulang ikut mematikan worker
db.$client.on("error", (error) => logError("Sambungan database putus", error));
