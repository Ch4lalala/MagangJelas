import { expect, test } from "vitest";
import { emptyCvItem } from "./profile.ts";
import { cvItemErrors } from "./profile-form.ts";

const errorsOf = (item: object) =>
  cvItemErrors({ ...emptyCvItem, title: "Judul", ...item })?.fields;

test("isi dari CV tanpa bulan harus dilengkapi, kecuali di bagian buatan sendiri", () => {
  expect(errorsOf({ kind: "project" })).toEqual({
    startMonth: "Isi bulan mulai.",
    endMonth: "Isi bulan selesai, atau centang kalau masih berjalan.",
  });
  expect(errorsOf({ kind: "project", isCurrent: true })).toEqual({
    startMonth: "Isi bulan mulai.",
  });
  expect(errorsOf({ kind: "custom", section: "Sertifikat" })).toBeUndefined();
  expect(
    errorsOf({ kind: "custom", section: "Sertifikat", endMonth: "2025-08" }),
  ).toEqual({ startMonth: "Isi bulan mulai." });
});

test("kota boleh kosong, tetapi jurusan dan kemampuan bahasa wajib", () => {
  const dates = { startMonth: "2025-01", endMonth: "2025-06" };
  expect(
    errorsOf({ kind: "experience", subtitle: "PT Rekaan", ...dates }),
  ).toBeUndefined();
  expect(errorsOf({ kind: "education", ...dates })).toEqual({
    subtitle: "Isi jurusannya.",
  });
  expect(errorsOf({ kind: "language" })).toEqual({
    subtitle: "Isi kemampuannya.",
  });
});
