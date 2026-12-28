import { inspect } from "node:util";
import { DrizzleQueryError, sql } from "drizzle-orm";
import { DatabaseError } from "pg";
import { expect, test, vi } from "vitest";

test("galat kueri tidak memuat nilai yang dikirim ke database", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://uji@127.0.0.1:1/uji");
  const { db } = await import("./index.ts");
  const error = await db
    .execute(sql`select ${"token-rahasia"}`)
    .catch((reason: Error) => reason);
  expect(inspect(error)).toContain("Failed query: select $1");
  expect(inspect(error)).toContain("ECONNREFUSED");
  expect(inspect(error, { showHidden: true })).not.toContain("token-rahasia");
});

test("galat PostgreSQL tidak memuat isi yang ditolak", async () => {
  await import("./index.ts");
  const cause = new DatabaseError(
    'invalid input syntax for type integer: "isi-rahasia"',
    1,
    "error",
  );
  cause.code = "23505";
  cause.constraint = "users_email_unique";
  cause.detail = "Key (email)=(isi-rahasia) already exists.";
  const text = inspect(new DrizzleQueryError("insert", [], cause), {
    showHidden: true,
  });
  expect(text).toContain("23505");
  expect(text).toContain("users_email_unique");
  expect(text).not.toContain("isi-rahasia");
});
