import { afterEach, expect, test, vi } from "vitest";
import { assertLocalDatabase } from "./assert-local-database.ts";

afterEach(() => vi.unstubAllEnvs());

test("menerima database lokal", () => {
  expect(() =>
    assertLocalDatabase("postgres://a:b@localhost:5432/magangjelas"),
  ).not.toThrow();
});

test.each([
  undefined,
  "",
  "postgres://a:b@postgres:5432/magangjelas",
  "postgres://a:b@db.contoh.com:5432/localhost",
  "postgres://a:b@localhost:5432/magangjelas?host=db.contoh.com",
])("menolak %s", (url) => {
  expect(() => assertLocalDatabase(url)).toThrow("database lokal");
});

test("menolak database lokal di server asli", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(() =>
    assertLocalDatabase("postgres://a:b@localhost:5432/magangjelas"),
  ).toThrow("database lokal");
});
