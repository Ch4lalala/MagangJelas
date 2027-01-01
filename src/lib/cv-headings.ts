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

const wordsOf: Record<SectionKind, string> = {
  education: "pendidikan education educations educational",
  project: "proyek project projects portofolio portfolio",
  organization:
    "organisasi organization organizations organizational organisation organisations organisational kepanitiaan leadership kepemimpinan extracurricular extracurriculars ekstrakurikuler involvement activities kegiatan aktivitas",
  language: "bahasa language languages",
  skill:
    "keahlian skill skills kemampuan keterampilan kompetensi competency competencies expertise tools technologies teknologi stack",
  summary: "ringkasan summary profil profile tentang about objective overview",
  contact: "kontak contact contacts",
  custom:
    "sertifikat sertifikasi certificate certificates certification certifications lisensi license licenses prestasi pencapaian penghargaan achievement achievements accomplishments award awards honor honors honours pelatihan training trainings kursus course courses seminar workshop workshops bootcamp relawan kerelawanan volunteer volunteers volunteering publikasi publication publications hobi minat interest interests hobby hobbies",
  // Berisi nama dan kontak orang lain, jadi tidak ikut disimpan
  other: "referensi reference references",
  experience:
    "pengalaman experience experiences employment pekerjaan magang internship internships karier karir",
};

const kindOf = new Map(
  Object.entries(wordsOf).flatMap(([kind, words]) =>
    words.split(" ").map((word) => [word, kind as SectionKind] as const),
  ),
);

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

// Keluarga, pemberi rekomendasi, dan data diri. Dicocokkan tanpa spasi, supaya judul
// yang hurufnya renggang juga kena
const privateTitles =
  "keluarga|family|families|orangtua|parents?|darurat|emergency|rekomendasi|recommendations?|testimoni|testimonials?|endorsements?|identitas|identity|status|agama|religion";
const privateHeading = new RegExp(
  `^(?:data|susunan|latarbelakang|riwayat|informasi|info|kontak|surat)?(?:${privateTitles})(?:background|information|info|details?|members?|contacts?|contactperson)?$`,
);
const privateWord = new RegExp(
  `${privateTitles}|alamat|address|domisili|domicile|kontak|contact|narahubung|refer|wali|saudara|sibling|spouse|pasangan|suami|recommend|rekomend|endorse|testimon|nikah|marital|kewarganegaraan|nationality`,
);
const lettersOf = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}]/gu, "");

export const isPrivateTitle = (text: string) =>
  privateWord.test(lettersOf(text)) ||
  /(?<!\p{L})(?:ayah|ibu|istri|kakak|adik|father|mother|brothers?|sisters?)(?!\p{L})/iu.test(
    text,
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
  if (privateHeading.test(lettersOf(text))) {
    return { kinds: ["other"], name: text.trim() };
  }
  const words = isSpaced
    ? splitWords(lettersOf(text))
    : lower.split(/[^\p{L}]+/u).filter(Boolean);
  if (!words || words.length > 6) return null;
  if (words.some((word) => !allWords.includes(word))) return null;

  const found = new Set(words.flatMap((word) => kindOf.get(word) ?? []));
  if (found.size === 0) {
    const weak = words.find((word) => word in weakWords);
    return weak ? { kinds: [weakWords[weak]], name: "" } : null;
  }
  const written = isSpaced
    ? words.join(" ")
    : (text === text.toUpperCase() ? lower : text).trim().replace(/\s+/g, " ");
  const kinds = [...found];
  return {
    // Pendidikan nonformal berisi kursus, bukan kampus
    kinds: /^pendidikan non-?\s?formal$/.test(lower)
      ? ["custom"]
      : // “Pengalaman Organisasi” berisi organisasi, bukan pekerjaan
        kinds.length > 1 && !workPattern.test(text)
        ? kinds.filter((kind) => kind !== "experience")
        : kinds,
    name: written.charAt(0).toUpperCase() + written.slice(1),
  };
}
