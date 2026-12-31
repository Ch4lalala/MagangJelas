import { expect, test } from "vitest";
import { emptyCvItem } from "./profile.ts";
import { cvItemErrors } from "./profile-form.ts";

const errorsOf = (item: object) =>
  cvItemErrors({ ...emptyCvItem, title: "Judul", ...item })?.fields;

test("bulan boleh kosong, asal selesainya tidak lebih awal dari mulainya", () => {
  for (const kind of ["project", "custom"]) {
    const item = { kind, section: "Sertifikat" };
    expect(errorsOf(item)).toBeUndefined();
    expect(errorsOf({ ...item, isCurrent: true })).toBeUndefined();
    expect(errorsOf({ ...item, startMonth: "2025-08" })).toBeUndefined();
    expect(errorsOf({ ...item, endMonth: "2025-08" })).toBeUndefined();
    expect(
      errorsOf({ ...item, startMonth: "2025-08", endMonth: "2025-08" }),
    ).toBeUndefined();
    expect(
      errorsOf({ ...item, startMonth: "2025-08", endMonth: "2025-07" }),
    ).toEqual({
      endMonth: "Bulan selesai tidak bisa lebih awal dari bulan mulai.",
    });
  }
});

test("kota boleh kosong, tetapi jurusan dan kemampuan bahasa wajib", () => {
  expect(
    errorsOf({ kind: "experience", subtitle: "PT Rekaan" }),
  ).toBeUndefined();
  expect(errorsOf({ kind: "education" })).toEqual({
    subtitle: "Isi jurusannya.",
  });
  expect(errorsOf({ kind: "language" })).toEqual({
    subtitle: "Isi kemampuannya.",
  });
});
