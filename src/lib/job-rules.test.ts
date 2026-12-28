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
  ["Paid internship fee.", false],
  [
    "Paid internship fee.\nMembuat dan menguji aplikasi web bersama tim.",
    false,
  ],
  ["Internship fee\nRequirements\nMust be a final-year student", false],
  ["You will get an internship fee. Must be a final-year student.", false],
  ["Mendapat uang saku dan internship fee setiap bulan", false],
  ["We pay a monthly internship fee", false],
  ["Participants must pay an internship fee", true],
  ["Peserta wajib membayar internship fee", true],
  ["Paid internship fee. Registration fee Rp50.000", true],
  ["Internship program fee is Rp1.000.000", true],
  ["Monthly fee: Rp 300.000 for the dormitory.", true],
  ["Monthly internship fee ditanggung peserta", true],
  ["Internship fee\nRp 750.000, dilunasi di awal", true],
  ["Benefits:\n- Internship fee\n- Certificate", false],
  ["Benefits: lunch, internship fee, and laptop", false],
  ["- Uang saku magang (paid internship fee)", false],
  ["- Magang dibayar (paid internship fee)", false],
  ["Internship fee Rp 1.500.000/bulan", false],
  ["You will receive an internship fee of IDR 1,500,000", false],
  ["Internship fee ditanggung perusahaan setiap bulan", false],
])("A1 mencari kata biaya di “%s”", (description, found) => {
  expect(mentionsFee({ ...job, description })).toBe(found);
  expect(statusOf({ description }, "A1")).toBe(found ? "check" : "passed");
});

test.each([
  ["Paid internship fee.", "passed"],
  ["Kamu mendapat uang saku setiap bulan", "passed"],
  ["Magang ini dibayar", "passed"],
  ["Program magang IT berbayar", "passed"],
  ["Interns receive a monthly allowance", "passed"],
  ["Mengelola paid ads dan media sosial", "check"],
  ["Program ini tanpa uang saku", "check"],
  ["Uang saku belum tersedia", "check"],
  ["Biaya pendaftaran Rp50.000 dibayar saat wawancara", "check"],
  ["Magang dibayar. Biaya makan ditanggung", "passed"],
  ["Biaya dibayar oleh peserta", "check"],
  ["Membuat halaman payment untuk toko", "check"],
])("A3 tanpa angka untuk “%s”: %s", (description, status) => {
  const unstated = { payMin: null, payMax: null, description };
  expect(statusOf(unstated, "A3")).toBe(status);
});

test.each([
  "Internship fee Rp 750.000 ditanggung peserta dan dilunasi sebelum hari pertama.",
  "Internship fee: IDR 1,500,000, payable before the program starts.",
  "Internship fee: Rp. 750.000, sudah termasuk sertifikat",
  "Kamu mendapat sertifikat, internship fee Rp 500.000",
  "There is an internship fee of USD 300 to cover training materials.",
  "The internship fee must be paid by the intern.",
  "Internship fee applies to all participants",
  "Monthly internship fee of Rp 300.000 for facilities",
  "Internship fee Rp 400.000 per bulan ditransfer ke rekening kami",
  "Peserta wajib menyiapkan internship fee Rp 300.000 per bulan.",
  "Internship fee bulanan ditagih setiap tanggal 1.",
  "Internship fee is Rp 300.000 per month, to be paid to the company.",
  "Internship fee (per month) is the intern's responsibility.",
  "Internship fee Rp 300.000 per bulan. Wajib dilunasi setiap tanggal 1.",
  "Kewajiban peserta:\n- Internship fee Rp 300.000 per bulan",
  "Kami menerima internship fee Rp 300.000 per bulan",
  "Peserta memberikan internship fee setiap bulan",
  "Rp 300.000 per bulan harus dibayar peserta",
])("uang dari peserta tidak lolos A1 dan A3: %s", (description) => {
  const change = { payMin: null, payMax: null, description };
  expect(statusOf(change, "A1")).toBe("check");
  expect(statusOf(change, "A3")).toBe("check");
  const quoted = { description, evidence: { pay: description } };
  expect(statusOf(quoted, "A3")).toBe("check");
});

test("A3 lolos dari penanda LinkedIn, karena isinya tidak disimpan", () => {
  const unstated = { payMin: null, payMax: null, description: null };
  expect(statusOf(unstated, "A3")).toBe("check");
  expect(statusOf({ ...unstated, evidence: { mentionsPay: true } }, "A3")).toBe(
    "passed",
  );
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
