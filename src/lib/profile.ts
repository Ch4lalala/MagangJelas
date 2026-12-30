import type { profileKind } from "../db/schema.ts";

export type ProfileKind = (typeof profileKind.enumValues)[number];

export type Contact = Record<
  "name" | "email" | "city" | "phone" | "linkedin" | "github" | "portfolio",
  string
>;

type Field = { label: string; missing: string };

type DatedSection = {
  heading: string;
  name: string;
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
  "education" | "experience" | "project" | "organization"
>;

export const datedSections: Record<DatedKind, DatedSection> = {
  education: {
    heading: "Pendidikan",
    name: "pendidikan",
    deleteText: "Hapus pendidikan ini",
    title: { label: "Kampus", missing: "Isi nama kampusnya." },
    subtitle: { label: "Jurusan", missing: "Isi jurusannya." },
    hasLocation: true,
    hasGpa: true,
    current: "Saya masih kuliah di sini",
  },
  experience: {
    heading: "Pengalaman kerja",
    name: "pengalaman kerja",
    deleteText: "Hapus pengalaman ini",
    title: { label: "Posisi", missing: "Isi posisinya." },
    subtitle: { label: "Tempat", missing: "Isi tempatnya." },
    hasLocation: true,
    hasPoints: true,
    current: "Saya masih bekerja di sini",
  },
  project: {
    heading: "Proyek",
    name: "proyek",
    deleteText: "Hapus proyek ini",
    title: { label: "Nama proyek", missing: "Isi nama proyeknya." },
    hasUrl: true,
    hasPoints: true,
    current: "Proyek ini masih berjalan",
  },
  organization: {
    heading: "Organisasi",
    name: "organisasi",
    deleteText: "Hapus organisasi ini",
    title: { label: "Posisi", missing: "Isi posisinya." },
    subtitle: { label: "Organisasi", missing: "Isi nama organisasinya." },
    hasLocation: true,
    hasPoints: true,
    current: "Saya masih aktif di sini",
  },
};

export const joinNames = (names: string[]) =>
  new Intl.ListFormat("id").format(names);

export const monthText = (month: string, year?: "numeric") =>
  new Date(month).toLocaleDateString("id", {
    month: "short",
    year,
    timeZone: "UTC",
  });

export function periodText(start: string, end: string | null) {
  const endText = end && monthText(end, "numeric");
  if (!endText) return `sejak ${monthText(start, "numeric")}`;
  if (start === end) return endText;
  const isSameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${monthText(start, isSameYear ? undefined : "numeric")} sampai ${endText}`;
}

export function contactText(contact: Contact) {
  const parts = [
    { name: "kota", value: contact.city, shown: contact.city },
    { name: "LinkedIn", value: contact.linkedin, shown: "LinkedIn" },
    { name: "GitHub", value: contact.github, shown: "GitHub" },
    { name: "nomor HP", value: contact.phone, shown: contact.phone },
  ];
  const filled = [
    ...parts.filter(({ value }) => value).map(({ shown }) => shown),
    ...(contact.portfolio ? ["portofolio"] : []),
  ];
  const missing = joinNames(
    parts.filter(({ value }) => !value).map(({ name }) => name),
  );
  return [
    filled.join(", "),
    missing &&
      `${missing.charAt(0).toUpperCase()}${missing.slice(1)} belum diisi.`,
  ]
    .filter(Boolean)
    .join(". ");
}
