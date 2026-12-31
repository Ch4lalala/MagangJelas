import { expect, test } from "vitest";
import { type CvEntry, findSaved } from "./match-cv.ts";

const entry = (values: Partial<CvEntry>): CvEntry => ({
  kind: "organization",
  title: "Staf Divisi Acara",
  subtitle: "Himpunan Rekaan",
  ...values,
});
const year = (writtenPeriod: string) => entry({ writtenPeriod });
const month = (startMonth: string) => entry({ startMonth });
const added = (saved: CvEntry[], items: CvEntry[]) => {
  const found = findSaved(saved, items);
  return items.filter((item) => !found.has(item));
};

const pairs: [string, CvEntry[]][] = [
  ["bulan lengkap", [month("2023-01"), month("2024-01")]],
  ["tahun saja", [year("2023"), year("2024")]],
  ["rentang tahun", [year("2022 - 2023"), year("2023 - 2024")]],
  ["bulan dan tahun", [year("2024"), month("2023-01")]],
  ["tahun dan tanpa tanggal", [entry({}), year("2024")]],
  ["tanpa tanggal", [entry({}), entry({})]],
  ["proyek", [entry({ kind: "project" }), entry({ kind: "project" })]],
];

test.each(pairs)("dua isi dengan nama sama di satu CV, %s", (_, items) => {
  expect(added([], items)).toEqual(items);

  // Dipindai ulang setelah bulannya dibiarkan atau dilengkapi di Profil, di urutan mana pun
  const asSaved = (item: CvEntry) => ({ ...item, writtenPeriod: undefined });
  const years = (item: CvEntry) => item.writtenPeriod?.match(/\d{4}/g) ?? [];
  const filled = (item: CvEntry) => ({
    ...asSaved(item),
    startMonth: item.startMonth ?? `${years(item)[0] ?? "2024"}-09-01`,
  });
  const ended = (item: CvEntry) =>
    item.startMonth
      ? asSaved(item)
      : { ...asSaved(item), endMonth: `${years(item).at(-1) ?? "2024"}-06-01` };
  const versions = [asSaved, filled, ended];
  for (const first of versions) {
    for (const second of versions) {
      const saved = [first(items[0]), second(items[1])];
      expect(added(saved, items)).toEqual([]);
      expect(added(saved.toReversed(), items)).toEqual([]);
    }
  }
});

test("isi tahun lain tetap ditambahkan ke profil yang sudah berisi", () => {
  const saved = [month("2023-01-01")];
  for (const items of [
    [month("2023-01"), year("2024")],
    [year("2024"), month("2023-01")],
  ]) {
    expect(added(saved, items)).toEqual([year("2024")]);
  }
  expect(added(saved, [month("2024-01")])).toEqual([month("2024-01")]);
});

test("keahlian dan bahasa yang sama hanya satu", () => {
  const skill = (title: string) => entry({ kind: "skill", title });
  const language = (subtitle: string) =>
    entry({ kind: "language", title: "Indonesia", subtitle });
  expect(added([skill("Vue 3")], [skill("Vue.js"), skill("Azure")])).toEqual([
    skill("Azure"),
  ]);
  expect(added([], [language("Aktif"), language("Bahasa ibu")])).toEqual([
    language("Aktif"),
  ]);
});
