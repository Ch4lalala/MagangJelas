import { expect, test } from "vitest";
import { itemText, periodText } from "./profile";

test.each([
  ["2023-09-01", null, true, "sejak Sep 2023"],
  ["2026-02-01", "2026-06-01", false, "Feb sampai Jun 2026"],
  ["2025-12-01", "2026-01-01", false, "Des 2025 sampai Jan 2026"],
  ["2025-08-01", "2025-08-01", false, "Agu 2025"],
  ["2025-08-01", null, false, "Agu 2025"],
  [null, "2025-08-01", false, "Agu 2025"],
  [null, null, false, ""],
  ["", "", true, ""],
])("waktu %s sampai %s ditulis singkat", (start, end, isCurrent, text) => {
  expect(periodText(start, end, isCurrent)).toBe(text);
});

test("tanpa bulan, tanggalnya tidak ditampilkan", () => {
  const item = { gpa: null, startMonth: null, endMonth: null };
  expect(itemText({ ...item, subtitle: "PT Rekaan", isCurrent: false })).toBe(
    "PT Rekaan",
  );
  expect(itemText({ ...item, subtitle: null, isCurrent: true })).toBe("");
});
