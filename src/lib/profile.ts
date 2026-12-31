import type { profileKind } from "../db/schema.ts";

export type ProfileKind = (typeof profileKind.enumValues)[number];

// Tanpa `missing`, isiannya boleh kosong
type Field = { label: string; missing?: string };

type DatedSection = {
  heading: string;
  deleteText: string;
  title: Field;
  subtitle?: Field;
  hasLocation?: boolean;
  hasGpa?: boolean;
  hasUrl?: boolean;
  hasPoints?: boolean;
  current: string;
};

export type DatedKind = Extract<
  ProfileKind,
  "education" | "experience" | "project" | "organization" | "custom"
>;

export const datedSections: Record<DatedKind, DatedSection> = {
  education: {
    heading: "Pendidikan",
    deleteText: "Hapus pendidikan ini",
    title: { label: "Kampus", missing: "Isi nama kampusnya." },
    subtitle: { label: "Jurusan", missing: "Isi jurusannya." },
    hasLocation: true,
    hasGpa: true,
    current: "Saya masih kuliah di sini",
  },
  experience: {
    heading: "Pengalaman kerja",
    deleteText: "Hapus pengalaman ini",
    title: { label: "Posisi", missing: "Isi posisinya." },
    subtitle: { label: "Tempat", missing: "Isi tempatnya." },
    hasLocation: true,
    hasPoints: true,
    current: "Saya masih bekerja di sini",
  },
  project: {
    heading: "Proyek",
    deleteText: "Hapus proyek ini",
    title: { label: "Nama proyek", missing: "Isi nama proyeknya." },
    hasUrl: true,
    hasPoints: true,
    current: "Proyek ini masih berjalan",
  },
  organization: {
    heading: "Organisasi",
    deleteText: "Hapus organisasi ini",
    title: { label: "Posisi", missing: "Isi posisinya." },
    subtitle: { label: "Organisasi", missing: "Isi nama organisasinya." },
    hasLocation: true,
    hasPoints: true,
    current: "Saya masih aktif di sini",
  },
  // Nama bagiannya ikut isinya
  custom: {
    heading: "",
    deleteText: "Hapus isi ini",
    title: { label: "Judul", missing: "Isi judulnya." },
    subtitle: { label: "Penyelenggara" },
    hasPoints: true,
    current: "Masih berlangsung",
  },
};

export const mainKinds = [
  "education",
  "experience",
  "project",
  "organization",
] as const;

export const emptyCvItem = {
  section: "",
  title: "",
  subtitle: "",
  location: "",
  url: "",
  gpa: "",
  startMonth: "",
  endMonth: "",
  isCurrent: false,
  bullets: [] as string[],
  writtenPeriod: "",
};

export const joinNames = (names: string[]) =>
  new Intl.ListFormat("id").format(names);

export const monthText = (month: string, year?: "numeric") =>
  new Date(month).toLocaleDateString("id", {
    month: "short",
    year,
    timeZone: "UTC",
  });

export function periodText(
  startMonth: string | null,
  endMonth: string | null,
  isCurrent: boolean,
) {
  const start = startMonth || endMonth;
  const end = endMonth || startMonth;
  if (!start || !end) return "";
  const endText = monthText(end, "numeric");
  if (isCurrent) return `sejak ${endText}`;
  if (start === end) return endText;
  const isSameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${monthText(start, isSameYear ? undefined : "numeric")} sampai ${endText}`;
}

export const itemText = ({
  subtitle,
  gpa,
  startMonth,
  endMonth,
  isCurrent,
}: {
  subtitle: string | null;
  gpa: string | null;
  startMonth: string | null;
  endMonth: string | null;
  isCurrent: boolean;
}) =>
  [subtitle, gpa && `IPK ${gpa}`, periodText(startMonth, endMonth, isCurrent)]
    .filter(Boolean)
    .join(", ");
