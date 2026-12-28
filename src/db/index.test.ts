import { inspect } from "node:util";
import { sql } from "drizzle-orm";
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
