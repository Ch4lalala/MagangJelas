import { expect, test } from "vitest";
import {
  isFiltered,
  jobListHref,
  jobQueryParams,
  parseJobQuery,
  reset,
  resetAll,
  shownSort,
  sortsFor,
  toggle,
} from "./job-query";

const empty = parseJobQuery({});

test("alamat ngawur jatuh ke nilai awal", () => {
  expect(
    parseJobQuery({
      cari: " \0 ",
      posisi: ["xx", "constructor"],
      kota: ["", " "],
      tayang: "999",
      urut: ["tutup", "terbaru"],
      halaman: "-1",
      asing: "1",
    }),
  ).toEqual(empty);
  expect(isFiltered(empty)).toBe(false);
});

test("tautan lama dengan saringan dan urutan Bayaran tetap terbuka", () => {
  const query = parseJobQuery({
    bayaran: "2-4",
    urut: "bayaran",
    mode: "hybrid",
  });
  expect(query).toEqual({ ...empty, mode: ["hybrid"] });
  expect(jobListHref(query)).toBe("/?mode=hybrid");
});

test("jumlah kota di alamat dibatasi setelah yang dobel dibuang", () => {
  const cities = Array.from({ length: 1700 }, (_, index) => `Kota ${index}`);
  expect(parseJobQuery({ kota: ["Kota 0", ...cities] }).kota).toEqual(
    cities.slice(0, 20),
  );
});

test("alamat dan saringan bisa bolak-balik tanpa berubah", () => {
  const query = parseJobQuery({
    cari: "  data   intern ",
    posisi: ["qa", "data", "qa"],
    kota: "Bandung",
    tayang: ["7", "30"],
    urut: "tutup",
    halaman: "2",
  });
  expect(query).toMatchObject({
    cari: "data intern",
    posisi: ["data", "qa"],
    kota: ["Bandung"],
    tayang: ["7"],
    halaman: 2,
  });
  expect(
    parseJobQuery({
      ...jobQueryParams(query),
      urut: "tutup",
      halaman: "2",
    }),
  ).toEqual(query);
});

test("mengubah saringan kembali ke halaman 1, dan reset semua menyimpan urutan", () => {
  const start = parseJobQuery({ halaman: "3", urut: "tutup", posisi: "qa" });
  const added = toggle(start, "mode", "wfo");
  expect(added).toMatchObject({ posisi: ["qa"], mode: ["wfo"], halaman: 1 });
  expect(toggle(added, "mode", "wfo").mode).toEqual([]);
  expect(reset(added, "posisi")).toMatchObject({ posisi: [], mode: ["wfo"] });
  expect(resetAll(added)).toEqual({ ...empty, urut: "tutup" });
});

test("Paling cocok hanya untuk yang sudah mengisi keahlian, dan jadi urutan awalnya", () => {
  const link = parseJobQuery({ urut: "cocok" });
  expect(shownSort(empty, sortsFor(true))).toBe("cocok");
  expect(shownSort(empty, sortsFor(false))).toBe("terbaru");
  expect(shownSort(link, sortsFor(false))).toBe("terbaru");
  expect(jobListHref(parseJobQuery({ urut: "terbaru" }))).toBe(
    "/?urut=terbaru",
  );
});
