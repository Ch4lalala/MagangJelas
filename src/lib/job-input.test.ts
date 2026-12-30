import { expect, test } from "vitest";
import {
  guessLanguage,
  isOnLinkedIn,
  parseAmount,
  parseDuration,
  parseWebAddress,
  sourceNameOf,
} from "./job-input";

test.each([
  ["lintasawan.example/karier", "https://lintasawan.example/karier"],
  [" http://a.co.id/x?y=1 ", "http://a.co.id/x?y=1"],
  ["javascript:alert(1)", null],
  ["javascript://a.com/%0aalert(1)", null],
  ["data:text/html,x", null],
  ["ftp://a.com", null],
  ["https://user:pass@a.com", null],
  ["mailto:a@b.com", null],
  ["localhost:3000", null],
  ["http://127.0.0.1/", null],
  ["bukan alamat", null],
])("alamat %s dibaca %s", (text, url) => {
  expect(parseWebAddress(text)).toBe(url);
});

test("nama sumber mengikuti tempat melamarnya", () => {
  const board = "https://id.linkedin.com/jobs/view/1";
  expect(isOnLinkedIn(board)).toBe(true);
  expect(isOnLinkedIn("https://notlinkedin.com/jobs")).toBe(false);
  expect(sourceNameOf(board, "job_board", "Awan")).toBe("LinkedIn");
  expect(sourceNameOf("https://www.a.com/1", "job_board", "Awan")).toBe(
    "a.com",
  );
  expect(sourceNameOf("https://awan.example/1", "company", "Awan")).toBe(
    "Awan",
  );
  expect(sourceNameOf("https://awan.example/1", "email", "Awan")).toBe("Awan");
  expect(sourceNameOf(board, "email", "Awan")).toBe("LinkedIn");
});

test.each([
  ["2.500.000", 2_500_000],
  ["2500000", 2_500_000],
  ["1,200", 1200],
  ["", null],
  ["2,5 juta", undefined],
  ["2.5", undefined],
  ["-1", undefined],
  ["0", undefined],
  ["99999999999", undefined],
])("bayaran “%s” dibaca %s", (text, amount) => {
  expect(parseAmount(text)).toBe(amount);
});

test.each([
  ["6 bulan", [6, 6]],
  ["3-6", [3, 6]],
  ["3 – 6 bulan", [3, 6]],
  ["3 sampai 6 bulan", [3, 6]],
  ["", [null, null]],
  ["6-3", undefined],
  ["0", undefined],
  ["setengah tahun", undefined],
])("lama magang “%s” dibaca %j", (text, months) => {
  const duration = parseDuration(text);
  expect(
    duration && [duration.durationMinMonths, duration.durationMaxMonths],
  ).toEqual(months);
});

test("bahasa ditebak dari isinya", () => {
  expect(guessLanguage("Build APIs for the order service")).toBe("en");
  expect(guessLanguage("Membuat API untuk layanan pesanan")).toBe("id");
  expect(guessLanguage("")).toBe("id");
});
