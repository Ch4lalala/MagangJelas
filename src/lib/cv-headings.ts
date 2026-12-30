export type SectionKind =
  | "education"
  | "experience"
  | "project"
  | "organization"
  | "language"
  | "skill"
  | "summary"
  | "custom"
  | "contact"
  | "other";

export type Heading = { kinds: SectionKind[]; name: string };

const customNames = {
  Sertifikat:
    "sertifikat sertifikasi certificate certificates certification certifications lisensi license licenses",
  Prestasi:
    "prestasi pencapaian penghargaan achievement achievements accomplishments award awards honor honors honours",
  Pelatihan:
    "pelatihan training trainings kursus course courses seminar workshop workshops bootcamp",
  Relawan: "relawan kerelawanan volunteer volunteers volunteering",
  Publikasi: "publikasi publication publications",
};

const wordsOf: Record<Exclude<SectionKind, "custom">, string> = {
  education: "pendidikan education educations educational",
  project: "proyek project projects portofolio portfolio",
  organization:
    "organisasi organization organizations organizational organisation organisations organisational kepanitiaan leadership kepemimpinan extracurricular extracurriculars ekstrakurikuler involvement activities kegiatan aktivitas",
  language: "bahasa language languages",
  skill:
    "keahlian skill skills kemampuan keterampilan kompetensi competency competencies expertise tools technologies teknologi stack",
  summary: "ringkasan summary profil profile tentang about objective overview",
  contact: "kontak contact contacts",
  other:
    "hobi minat interest interests hobby hobbies referensi reference references",
  experience:
    "pengalaman experience experiences employment pekerjaan magang internship internships karier karir",
};

const kindOf = new Map<string, [SectionKind, string?]>([
  ...Object.entries(wordsOf).flatMap(([kind, words]) =>
    words
      .split(" ")
      .map((word) => [word, [kind as SectionKind]] as [string, [SectionKind]]),
  ),
  ...Object.entries(customNames).flatMap(([name, words]) =>
    words
      .split(" ")
      .map(
        (word) => [word, ["custom", name]] as [string, [SectionKind, string]],
      ),
  ),
]);

// “Academic Projects” berisi proyek, sedangkan “Academic” sendirian berarti pendidikan
const weakWords: Record<string, SectionKind> = {
  academic: "education",
  akademik: "education",
  career: "experience",
};
const fillers = new Set(
  "riwayat latar belakang kerja profesional professional nonformal work working history background relevant relevan and dan atau or of teknis technical tech soft hard core key utama saya me diri singkat formal non lain lainnya additional other tambahan my personal pribadi selected related area bidang field campus kampus".split(
    " ",
  ),
);
const allWords = [
  ...kindOf.keys(),
  ...Object.keys(weakWords),
  ...fillers,
].toSorted((one, other) => other.length - one.length);

// Data pribadi bisa muncul tanpa judul, jadi barisnya sendiri juga menutup bagian sebelumnya
const personalPatterns = [
  /^[^\p{L}\d]*(?:(?:data|informasi|info|identitas|detail)\s*(?:pribadi|diri|personal)|personal\s*(?:data|details?|info(?:rmation)?|particulars)|biodata)\s*(?:[:\t]|$)/iu,
  /^[^\p{L}\d]*(?:nama(?: lengkap)?|(?:full )?name|ttl|jenis kelamin|gender|sex|agama|religion|kewarganegaraan|nationality|status (?:pernikahan|perkawinan)|marital status|usia|umur|age|nik)\s*[:\t]/iu,
  /(?<!\p{L})(?:(?:tempat|tanggal|tgl\.?)\s*lahir|lahir\s*(?:di|pada|tanggal|:)|(?:date|place) of birth|birth\s*(?:date|place)|d\.?o\.?b|born (?:in|on))(?!\p{L})/iu,
];
// Canva merenggangkan huruf judul tanpa menyisakan jarak antarkata: “W O R K E X P E R I E N C E”
const spacedPattern = /^[\p{L}&/](?:\s+[\p{L}&/]){3,}$/u;

export const isPersonal = (text: string) =>
  personalPatterns.some((pattern) =>
    pattern.test(spacedPattern.test(text) ? text.replace(/\s/g, "") : text),
  );

function splitWords(letters: string): string[] | null {
  if (!letters) return [];
  for (const word of allWords) {
    if (!letters.startsWith(word)) continue;
    const rest = splitWords(letters.slice(word.length));
    if (rest) return [word, ...rest];
  }
  return null;
}

const workPattern =
  /(?<!\p{L})(?:work|kerja|employment|pekerjaan|magang|internships?|(?:experiences?|pengalaman)\s*(?:&|and|dan|\/)|(?:&|and|dan|\/)\s*(?:experiences?|pengalaman)$)(?!\p{L})/iu;

export function headingOf(line: string): Heading | null {
  const text = line.replace(/^\d{1,2}[.)]\s+/, "").replace(/\s*:$/, "");
  if (/[\d\t:]/.test(text)) return null;
  const lower = text.toLowerCase();
  const isSpaced = spacedPattern.test(text);
  const words = isSpaced
    ? splitWords(lower.replace(/[^\p{L}]/gu, ""))
    : lower.split(/[^\p{L}]+/u).filter(Boolean);
  if (!words || words.length > 6) return null;
  if (words.some((word) => !allWords.includes(word))) return null;

  // Pendidikan nonformal berisi kursus, bukan kampus
  if (/^pendidikan non-?\s?formal$/.test(lower)) {
    return { kinds: ["custom"], name: "Pelatihan" };
  }

  const found = words.flatMap((word) => {
    const kind = kindOf.get(word);
    return kind ? [kind] : [];
  });
  if (found.length === 0) {
    const weak = words.find((word) => word in weakWords);
    return weak ? { kinds: [weakWords[weak]], name: "" } : null;
  }
  const kinds = [...new Set(found.map(([kind]) => kind))];
  const customs = [...new Set(found.flatMap(([, name]) => name ?? []))];
  const written =
    isSpaced || text === text.toUpperCase()
      ? words.join(" ")
      : text.trim().replace(/\s+/g, " ");
  return {
    // “Pengalaman Organisasi” berisi organisasi, bukan pekerjaan
    kinds:
      kinds.length > 1 && !workPattern.test(text)
        ? kinds.filter((kind) => kind !== "experience")
        : kinds,
    name:
      customs.length === 1 && !kinds.includes("organization")
        ? customs[0]
        : written.charAt(0).toUpperCase() + written.slice(1),
  };
}
