import { expect, test } from "vitest";
import {
  applicantsIn,
  cityIn,
  cleanTitle,
  datesIn,
  figuresOnly,
  isOtherField,
  isWrittenSkill,
  mentionsInternship,
  payIn,
  readFields,
  remoteTitle,
  roleGroupsIn,
} from "./read-text.ts";

const now = new Date("2026-12-28T03:00:00Z");

test.each([
  [
    "Solutions Consultant Intern(A02279)",
    "Jakarta",
    "Solutions Consultant Intern",
  ],
  ["IT Internship - Jakarta", "Jakarta", "IT Internship"],
  ["Data Intern (REQ-12345) (Bandung)", "Bandung", "Data Intern"],
  ["IT Internship - Jakarta", "Bandung", "IT Internship - Jakarta"],
  ["Data Intern (Batch 2027)", null, "Data Intern (Batch 2027)"],
  [
    "Product Designer (UI/UX) Intern",
    "Jakarta",
    "Product Designer (UI/UX) Intern",
  ],
  ["Digitalization Intern #2", "Jakarta", "Digitalization Intern #2"],
])("judul %s di kota %s menjadi %s", (title, city, cleaned) => {
  expect(cleanTitle(title, city)).toBe(cleaned);
});

test.each([
  ["Uang saku Rp2.500.000 per bulan", 2_500_000, 2_500_000, "IDR", "month"],
  ["Gaji Rp 2 - 3 juta/bulan", 2_000_000, 3_000_000, "IDR", "month"],
  ["Rp2,5 juta sebulan", 2_500_000, 2_500_000, "IDR", "month"],
  ["IDR 3,000,000 – 4,000,000 monthly", 3_000_000, 4_000_000, "IDR", "month"],
  ["USD 10/hour", 10, 10, "USD", "hour"],
  ["Rp150rb/hari", 150_000, 150_000, "IDR", null],
])("membaca bayaran %s", (text, payMin, payMax, payCurrency, payPeriod) => {
  expect(payIn(text)).toEqual({ payMin, payMax, payCurrency, payPeriod });
});

test("angka yang bukan bayaran tidak dibaca", () => {
  expect(payIn("Omzet Rp 10 miliar")).toBeNull();
  const fields = readFields(
    "Web Intern",
    "Pendanaan Rp5.000.000 per bulan untuk komunitas",
    now,
  );
  expect(fields.payMin).toBeNull();
});

test("bayaran yang berbeda-beda dikosongkan, kutipannya tetap ada", () => {
  const fields = readFields(
    "Web Intern",
    "Gaji Rp2.000.000 per bulan\nGaji Rp5.000.000 per bulan",
    now,
  );
  expect(fields.payMin).toBeNull();
  expect(fields.evidence.pay).toBe("Gaji Rp2.000.000 per bulan");
});

test.each([
  ["31 Januari 2027", ["2027-01-31"]],
  ["January 31st, 2027", ["2027-01-31"]],
  ["5/1/2027", ["2027-01-05"]],
  ["12/20/2022 - 20:18", ["2022-12-20"]],
  ["12 Feb", ["2027-02-12"]],
  ["2027-02-30", []],
])("membaca tanggal %s", (text, dates) => {
  expect(datesIn(text, now)).toEqual(dates);
});

test.each([
  ["Software Engineer Intern", true],
  ["Magang Data Analyst", true],
  ["Audit Intern Staff", false],
  ["Internal Auditor", false],
  ["International Sales", false],
])("mengenali magang: %s", (title, isInternship) => {
  expect(mentionsInternship(title)).toBe(isInternship);
});

test("bidang IT dibedakan dari bidang lain", () => {
  expect(roleGroupsIn("Backend Developer Intern")).toEqual([
    "software_engineer",
  ]);
  expect(isOtherField("Marketing Intern")).toBe(true);
  expect(isOtherField("Data Entry Intern")).toBe(false);
  expect(isOtherField("IT Operations Intern")).toBe(false);
});

test("kota dan mode kerja yang lebih dari satu tidak ditebak", () => {
  expect(cityIn("Kantor Jakarta Selatan")).toBe("Jakarta Selatan");
  expect(cityIn("Bandung atau Surabaya")).toBeNull();
  const { workMode } = readFields("Web Intern", "Hybrid atau WFO", now);
  expect(workMode).toBe("unknown");
});

test("lama magang tidak tertukar dengan pengalaman", () => {
  const read = (text: string) => {
    const { durationMinMonths, durationMaxMonths } = readFields("", text, now);
    return [durationMinMonths, durationMaxMonths];
  };
  expect(read("Durasi magang 3-6 bulan")).toEqual([3, 6]);
  expect(read("Pengalaman magang 6 bulan")).toEqual([null, null]);
});

test("magang jarak jauh yang ditulis ulang per kota dianggap satu", () => {
  const [first, ...others] = [
    "Magang Web (Remote) - Kota Bandung",
    "Magang Web (Remote) - Kabupaten Ciamis",
    "Magang Web (Remote Seluruh Indonesia)",
    "Magang Web Remote Surabaya",
  ].map(remoteTitle);
  expect(others).toEqual([first, first, first]);
  expect(remoteTitle("Magang Data (Remote) - Kota Bandung")).not.toBe(first);
  expect(remoteTitle("IT Intern Jakarta")).toBeNull();
});

test("kutipan LinkedIn hanya berisi angka dan tanggalnya", () => {
  const evidence = {
    pay: "Uang saku Rp 2 - 3 juta per bulan, tanyakan ke Rina Uji",
    closesAt: "Tutup 31 Januari 2027, kirim ke Rina Uji",
  };
  expect(figuresOnly(evidence, "2027-01-31", now)).toEqual({
    pay: "Rp 2 - 3 juta per bulan",
    closesAt: "31 Januari 2027",
  });
  expect(
    figuresOnly(
      { pay: "Gaji kompetitif, hubungi Rina Uji", closesAt: "Rina Uji" },
      null,
      now,
    ),
  ).toEqual({});
});

test.each([
  ["Pelacakan bug", true],
  ["Bahasa Jepang", true],
  ["Blazor", true],
  ["Model quantization", true],
  ["JavaScript", true],
  ["Rina Perekrut-Uji", false],
  ["Hubungi Rina segera", false],
  ["Rahasia dagang", false],
])("keahlian LinkedIn “%s” boleh disimpan: %s", (skill, isAllowed) => {
  const text =
    "Log every bug and quantize models. Fluent in Japanese, basic JS and Blazor.\nRina leads the team.\nContact Rina Perekrut-Uji for details";
  expect(isWrittenSkill(skill, text)).toBe(isAllowed);
});

test("“West Java” bukan keahlian Java", () => {
  const skillsIn = (text: string) => readFields("Web Intern", text, now).skills;
  expect(skillsIn("Bandung, West Java, Indonesia")).toEqual([]);
  expect(skillsIn("Bandung, West Java. Menulis Java")).toEqual(["Java"]);
});

test.each([
  ["Mahasiswa aktif jurusan IT", ["student"]],
  ["Minimal semester 5", ["student"]],
  ["Currently enrolled in an IT degree", ["student"]],
  ["No experience needed, fresh graduates are welcome", ["fresh_graduate"]],
  ["Mahasiswa/i aktif atau lulusan baru", ["student", "fresh_graduate"]],
  ["Mahasiswa aktif. Tidak menerima fresh graduate", ["student"]],
  ["Aplikasi kami membantu mahasiswa belajar", []],
])("peserta terbaca dari “%s”", (text, applicants) => {
  expect(applicantsIn(text)).toEqual(applicants);
});
