import { expect, test } from "vitest";
import { checkRules, mentionsFee } from "./job-rules";

const job: Parameters<typeof checkRules>[0] = {
  title: "Backend Intern",
  description: "Yang akan kamu kerjakan\n- Membuat API",
  descriptionOriginal: null,
  roleGroups: ["software_engineer"],
  skills: ["Node.js"],
  payMin: 2_500_000,
  payMax: 2_500_000,
  payCurrency: "IDR",
  payPeriod: "month",
  workMode: "wfo",
  closesAt: "2026-12-28",
  sourceName: "Lumbung Kode",
  sourceUrl: "https://lumbungkode.example/karier",
  applyVia: "company",
};
const now = new Date("2026-12-28T10:00:00Z");
const statusOf = (change: Partial<typeof job>, code: string) =>
  checkRules({ ...job, ...change }, now).find((rule) => rule.code === code)
    ?.status;

test("lowongan yang lengkap lolos semua aturan", () => {
  expect(checkRules(job, now).every(({ status }) => status === "passed")).toBe(
    true,
  );
});

test.each([
  [{ title: "Backend Intern (Unpaid)" }],
  [{ title: "UN-PAID internship" }],
  [{ title: "Non paid Intern" }],
  [{ title: "Un paid Intern" }],
  [{ title: "Non\u2011paid Intern" }],
  [{ title: "Non \u2013 paid Intern" }],
  [{ title: "Un\u200bpaid Intern" }],
  [{ title: "Un\u00adpaid Intern" }],
  [{ title: "Non\u00a0paid Intern" }],
  [{ description: "This internship is not paid." }],
  [{ description: "Magang ini tidak berbayar." }],
  [{ description: "Magang tanpa gaji" }],
  [{ description: "Tidak ada\ngaji untuk peserta" }],
  [{ description: "Magang ini tidak dibayar." }],
  [{ descriptionOriginal: "This is an unpaid role." }],
])("A4 melanggar walaupun gajinya terisi: %j", (change) => {
  expect(statusOf(change, "A4")).toBe("broken");
});

test.each([
  "Paid internship, prepaid laptop",
  "Magang berbayar, digaji setiap bulan",
  "Paham konsep payment dan nonblocking I/O",
])("A4 meloloskan “%s”", (description) => {
  expect(statusOf({ description }, "A4")).toBe("passed");
});

test("A7 meminta lowongan lama tanpa tanggal tutup dicek", () => {
  const old = { closesAt: null, publishedAt: new Date("2023-01-06") };
  expect(statusOf(old, "A7")).toBe("check");
  expect(statusOf({ ...old, publishedAt: now }, "A7")).toBe("passed");
  expect(statusOf({ ...old, closesAt: "2026-12-28" }, "A7")).toBe("passed");
});

test.each([
  ["Peserta membayar deposit Rp200 ribu", true],
  ["Biaya pendaftaran Rp50 ribu", true],
  ["There is a registration fee", true],
  ["Suka kopi (coffee) dan depositori data", false],
  ["Magang berbayar, dibayar setiap bulan", false],
])("A1 mencari kata biaya di “%s”", (description, found) => {
  expect(mentionsFee({ ...job, description })).toBe(found);
  expect(statusOf({ description }, "A1")).toBe(found ? "check" : "passed");
});

test("A1 meminta dicek kalau AI tidak yakin soal biaya", () => {
  expect(statusOf({ evidence: { isFeeUnclear: true } }, "A1")).toBe("check");
});

test.each([
  [{ roleGroups: [] }, "A2", "check"],
  [{ payMin: null, payMax: null }, "A3", "check"],
  [{ workMode: "unknown" as const }, "A5", "check"],
  [{ workMode: "wfh_global" as const }, "A6", "check"],
  [{ closesAt: "2026-12-27" }, "A7", "broken"],
  [{ closesAt: null }, "A7", "passed"],
  [{ sourceUrl: "https://id.linkedin.com/jobs/1" }, "A9", "check"],
])("%j membuat %s %s", (change, code, status) => {
  expect(statusOf(change, code)).toBe(status);
});
