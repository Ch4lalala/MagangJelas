import { skillName } from "../worker/read-text.ts";
import type { ProfileKind } from "./profile.ts";

export type CvEntry = {
  kind: ProfileKind;
  title: string;
  section?: string | null;
  subtitle?: string | null;
  startMonth?: string | null;
  endMonth?: string | null;
  // Waktu yang tertulis di CV kalau bulannya tidak lengkap, misalnya “2023”
  writtenPeriod?: string;
};

// Hanya boleh ada satu per nama, walaupun kemampuan bahasanya berbeda
const isUnique = ({ kind }: CvEntry) =>
  kind === "summary" || kind === "skill" || kind === "language";

const nameOf = ({ kind, section, title, subtitle }: CvEntry) =>
  JSON.stringify(
    [
      kind,
      kind === "summary" ? "" : kind === "skill" ? skillName(title) : title,
      ...(isUnique({ kind, title }) ? [] : [section ?? "", subtitle ?? ""]),
    ].map((text) => text.toLowerCase()),
  );

const monthOf = ({ startMonth, endMonth }: CvEntry) =>
  (startMonth || endMonth || "").slice(0, 7);
const yearsOf = ({ writtenPeriod }: CvEntry): string[] =>
  writtenPeriod?.match(/\d{4}/g) ?? [];
const isUndated = (item: CvEntry) =>
  !monthOf(item) && yearsOf(item).length === 0;

// Asisten di tempat yang sama pada tahun lain tetap pengalaman yang berbeda. Bulan yang
// dilengkapi atau dikosongkan di Profil tidak membuat isi CV yang sama menjadi isi baru
const isSame = (item: CvEntry, saved: CvEntry) =>
  nameOf(item) === nameOf(saved) &&
  (item.kind === "education" ||
    isUndated(item) ||
    !monthOf(saved) ||
    (monthOf(item)
      ? monthOf(item) === monthOf(saved)
      : yearsOf(item).includes(monthOf(saved).slice(0, 4))));

// Satu isi di profil hanya mewakili satu isi CV, jadi dua isi yang mirip di CV tetap dua
export function findSaved<Item extends CvEntry>(
  saved: CvEntry[],
  items: Item[],
) {
  const found = new Set<Item>();
  const names = new Set(saved.filter(isUnique).map(nameOf));
  for (const item of items.filter(isUnique)) {
    if (names.has(nameOf(item))) found.add(item);
    names.add(nameOf(item));
  }

  const owners = new Map<CvEntry, Item>();
  // Pasangan yang sudah terpakai boleh diambil kalau pemiliknya cocok dengan isi lain
  const claim = (item: Item, tried: Set<CvEntry>): boolean =>
    saved.some((other) => {
      if (tried.has(other) || !isSame(item, other)) return false;
      tried.add(other);
      const owner = owners.get(other);
      if (owner && !claim(owner, tried)) return false;
      owners.set(other, item);
      return true;
    });
  // Yang waktunya paling jelas didahulukan
  const certainty = (item: Item) =>
    monthOf(item) ? 0 : isUndated(item) ? 2 : 1;
  for (const item of items
    .filter((item) => !isUnique(item))
    .toSorted((one, other) => certainty(one) - certainty(other))) {
    if (claim(item, new Set())) found.add(item);
  }
  return found;
}
