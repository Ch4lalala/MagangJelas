import {
  cities,
  compact,
  monthName,
  months,
  skillName,
  skillNames,
  skillWord,
  skillWords,
} from "../worker/read-text.ts";

// Bagian yang terpisah jarak lebar di satu baris dipisah dengan tab
export type CvLine = { text: string; x: number };

export type CvItem = {
  title: string;
  subtitle: string;
  startMonth: string;
  endMonth: string;
  isCurrent: boolean;
};

export type CvResult = {
  skills: string[];
  education?: CvItem;
  experiences: CvItem[];
};

const headings: [string, RegExp][] = [
  ["education", /^(pendidikan|educations?|educational|academic|akademik)$/],
  [
    "organization",
    /^(organisasi|organi[sz]ations?|organi[sz]ational|kepanitiaan|volunteers?|volunteering|relawan|leadership|kepemimpinan)$/,
  ],
  ["project", /^(proyek|projects?|portofolio|portfolio)$/],
  [
    "experience",
    /^(pengalaman|experiences?|employment|pekerjaan|magang|internships?|career|karier|karir)$/,
  ],
  [
    "other",
    /^(keahlian|skills?|kemampuan|keterampilan|kompetensi|competenc(y|ies)|sertifika(t|si)|certificat(es?|ions?)|pelatihan|trainings?|bahasa|languages?|prestasi|achievements?|awards?|honors?|penghargaan|ringkasan|summary|profile?|tentang|about|objective|kontak|contacts?|hobi|minat|interests?|hobbies|referensi|references?|publikasi|publications?|kursus|courses?|coursework|lisensi|licenses?|tools|technologies|teknologi|seminar|activities|kegiatan|aktivitas)$/,
  ],
];
const headingFillers =
  /^(riwayat|latar|belakang|kerja|profesional|professional|work|working|history|background|relevant|relevan|and|dan|atau|or|teknis|technical|soft|hard|core|key|utama|saya|me|diri|singkat|formal|non|lain|lainnya|additional|other|tambahan|my|personal|pribadi|selected|related)$/;

// Data pribadi bisa muncul tanpa judul, jadi barisnya sendiri juga menutup bagian sebelumnya
const personalPatterns = [
  /^[^\p{L}\d]*(?:(?:data|informasi|info|identitas|detail)\s*(?:pribadi|diri|personal)|personal\s*(?:data|details?|info(?:rmation)?|particulars)|biodata)\s*(?:[:\t]|$)/iu,
  /^[^\p{L}\d]*(?:nama(?: lengkap)?|(?:full )?name|ttl|jenis kelamin|gender|sex|agama|religion|kewarganegaraan|nationality|status (?:pernikahan|perkawinan)|marital status|usia|umur|age|nik)\s*[:\t]/iu,
  /(?<!\p{L})(?:(?:tempat|tanggal|tgl\.?)\s*lahir|lahir\s*(?:di|pada|tanggal|:)|(?:date|place) of birth|birth\s*(?:date|place)|d\.?o\.?b|born (?:in|on))(?!\p{L})/iu,
];

function headingOf(line: string) {
  // Ada template yang merenggangkan hurufnya: “P E N D I D I K A N”
  const text = /^\p{L}( +\p{L})+$/u.test(line) ? line.replace(/ /g, "") : line;
  if (personalPatterns.some((pattern) => pattern.test(text))) return "other";
  const words = text
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  if (words.length > 6 || /\d/.test(text)) return null;
  const kinds = words.map(
    (word) =>
      headings.find(([, pattern]) => pattern.test(word))?.[0] ??
      (headingFillers.test(word) ? "" : null),
  );
  if (kinds.includes(null)) return null;
  // “Pengalaman Organisasi” berisi organisasi, bukan pekerjaan
  return headings.find(([kind]) => kinds.includes(kind))?.[0] ?? null;
}

function sectionOf(lines: CvLine[], wanted: string) {
  let current: string | null = null;
  return lines.filter(({ text }) => {
    const heading = headingOf(text);
    if (heading) current = heading;
    return !heading && current === wanted;
  });
}

const monthPattern = `(?:\\d{1,2} )?${monthName}\\.?,?\\s*(?:((?:19|20)\\d{2})|['’](\\d{2}))?|(?:\\d{1,2}[/.])?(0?[1-9]|1[0-2])\\s?[/.]\\s?((?:19|20)\\d{2})|((?:19|20)\\d{2})`;
const nowPattern =
  "sekarang|saat ini|kini|present|now|current(?:ly)?|today|ongoing";
const datePattern = new RegExp(
  `(?<![\\p{L}\\d])\\(?(?:${monthPattern})(?:\\s*(?:-|–|—|−|~|s\\.?\\/?d\\.?|sampai|hingga|to|until)\\s*(?:(${nowPattern})|${monthPattern}))?\\)?(?![\\p{L}\\d])`,
  "iu",
);

const exactDatePattern = new RegExp(
  `(?<!\\d)(?:\\d{1,2} ${monthName}\\.?,? \\d{4}|${monthName}\\.? \\d{1,2},? \\d{4}|\\d{1,2}([-/.])\\d{1,2}\\1\\d{4}|\\d{4}-\\d{2}-\\d{2})(?!\\d)`,
  "iu",
);

function readMonth(parts: (string | undefined)[], otherYear?: string) {
  const [name, year, shortYear, number, numberYear, onlyYear] = parts;
  const month = name
    ? months.find(([start]) => start.test(name))?.[1]
    : Number(number);
  return {
    month: month || null,
    year:
      year ??
      (shortYear && `20${shortYear}`) ??
      numberYear ??
      onlyYear ??
      otherYear,
  };
}

function periodIn(text: string) {
  const match = datePattern.exec(text);
  if (!match) return null;
  const [written, ...parts] = match;
  const now = parts[6];
  const end = readMonth(parts.slice(7));
  // “Jan – Jun 2026” menulis tahunnya sekali
  const start = readMonth(parts.slice(0, 6), end.year);
  if (!start.year) return null;
  // Satu tanggal lengkap adalah tanggal lahir atau tanggal surat, bukan masa kerja
  if (!now && !end.year && exactDatePattern.test(text)) return null;
  const write = ({ month, year }: typeof start) =>
    month && year ? `${year}-${String(month).padStart(2, "0")}` : "";
  const startMonth = write(start);
  return {
    rest: text.replace(written, "\t"),
    startMonth,
    endMonth: now ? "" : end.year ? write(end) : startMonth,
    isCurrent: Boolean(now),
  };
}

// Nomor HP dikenali dari banyaknya angka, karena pemisahnya bisa strip panjang, garis miring, atau titik.
// Perum Bulog dan sejenisnya nama perusahaan, bukan perumahan
const homePattern = String.raw`\S+@\S+|[(+]*\d(?:[^\p{L}\d\t]{0,4}\d){7,}\)?|(?<!\d)\d{5}(?!\d)|(?<!\p{L})(?:perum(?! (?:bulog|peruri|damri|perhutani|perumnas|lkbn|jasa tirta))|perumahan|komplek|kompleks|kavling|dusun|dsn|kec(?:amatan)?|kel(?:urahan)?|kab(?:upaten)?|rt|rw|kode pos)(?!\p{L}).*|(?<!\p{L})(?:alamat|address|domisili|domicile|tempat tinggal)(?: \p{L}+)?\s*[:\t].*|^[^\p{L}\d]*(?:alamat|domisili)(?!\p{L}).*`;
const contactPattern = new RegExp(
  String.raw`${homePattern}|(?:https?:\/\/|www\.)\S+|(?<!\p{L})(?:jl|jln|jalan|gg|gang|no\.?\s*\d+)(?!\p{L}).*`,
  "giu",
);
const hasHome = (text: string) => new RegExp(homePattern, "iu").test(text);
const addressWords =
  /(?<!\p{L})(?:desa|kampung|kp|griya|blok|block|asrama|kost?|apartemen|apartment|rusun\p{L}*|cluster|villa|residence|regency|estate|street|avenue|road)(?!\p{L})/iu;
const placeWords =
  /(?<!\p{L})(?:indonesia|remote|hybrid|on-?site|wfo|wfh|kota|city|dki|(?:west|east|central|south|north) java|jawa (?:barat|timur|tengah)|banten|bali|sumatera utara|sulawesi selatan)(?!\p{L})/giu;

const isPlace = (text: string) =>
  !/\p{L}/u.test(
    cities
      .reduce((rest, [, words]) => rest.replace(words, " "), text)
      .replace(placeWords, " "),
  );

function tidy(text: string) {
  const pieces = text
    .replace(/^[^\p{L}\d(]+|[^\p{L}\d).+#]+$/gu, "")
    .split(/,\s*/);
  while (pieces.length > 1 && isPlace(pieces[pieces.length - 1])) pieces.pop();
  return pieces.join(", ").replace(/\s+/g, " ").slice(0, 150).trim();
}

const placeOfWork =
  /(?<!\p{L})(pt|cv|tbk|inc|ltd|llc|corp|universit(?:as|y)|institut|politeknik|bank|dinas|kementerian|badan|yayasan|himpunan|studio|lab(?:oratorium)?|company|kantor|pemerintah|group|startup|club|community|komunitas)(?!\p{L})/iu;
const roleOfWork =
  /(?<!\p{L})(interns?|internship|magang|developer|engineer|programmer|asisten|assistant|staff?|analyst|analis|designer|desainer|freelancer?|tester|qa|admin|manager|lead|mentor|tutor|teknisi|technician|support|specialist|officer|frontend|front-end|backend|back-end|full-?stack)(?!\p{L})/iu;

const isWork = (text: string) =>
  placeOfWork.test(text) || roleOfWork.test(text);

function partsOf(text: string, isNearHome = hasHome(text)) {
  const pieces = text
    .replace(contactPattern, "\t")
    .split(/(,\s*|\t|\s[|•·–—-]\s)/);
  const address = pieces.findIndex(
    (piece) => addressWords.test(piece) && !isWork(piece),
  );
  return (
    pieces
      .slice(0, address < 0 ? undefined : address)
      .join("")
      .split(/\t|\s[|•·–—-]\s|\s+(?:at|di)\s+|\s@\s/)
      .map(tidy)
      // Di dekat nomor HP, nama yang tidak jelas bisa jadi potongan alamat
      .filter((part) => part && !isPlace(part) && (!isNearHome || isWork(part)))
  );
}

const campusWords =
  /(?<!\p{L})(universit(?:as|y)|univ|institut[e]?|politeknik|polytechnic|sekolah tinggi|college|akademi|academy|stmik|stikom|stie|stt|binus|itb|its|ugm|ui|ipb|undip|telkom university)(?!\p{L})/iu;
const majorWords =
  /(?<!\p{L})(s-?1|s-?2|d-?3|d-?4|sarjana|diploma|bachelor|undergraduate|b\.?sc|s\.?kom|jurusan|prodi|program studi|major|teknik|teknologi|technology|engineering|informati(?:ka|cs)|sistem informasi|information systems?|ilmu|science|komputer|computer|statistik\w*|matematika|desain|design|manajemen|management)(?!\p{L})/iu;
const gradePattern =
  /(?<!\p{L})(?:ipk|gpa|cgpa)(?!\p{L})[^\d\t]*[\d.,]+(?:\s*(?:\/|dari|of|out of)\s*[\d.,]+)?/giu;

function readEducation(lines: CvLine[]): CvItem | undefined {
  const index = lines.findIndex(
    ({ text }) => campusWords.test(text) && !bullet.test(text),
  );
  if (index < 0) return undefined;
  const next = lines.findIndex(
    ({ text }, other) =>
      other > index &&
      /(?<!\p{L})(sm[ak]n?|man|high school|vocational)(?!\p{L})/iu.test(text),
  );
  const nearby = [
    lines[index],
    ...lines.slice(index + 1, Math.min(index + 4, next < 0 ? Infinity : next)),
    ...lines.slice(Math.max(0, index - 2), index).toReversed(),
  ].map(({ text }) => text.replace(gradePattern, "\t"));
  const period = nearby.map(periodIn).find((found) => found !== null);
  const parts = nearby.flatMap((text) => {
    const found = partsOf(periodIn(text)?.rest ?? text, false);
    // “S1 Informatika, Universitas Rekaan” ditulis di satu bagian
    return found.flatMap((part) =>
      campusWords.test(part) && majorWords.test(part.replace(campusWords, ""))
        ? part.split(/,\s*/)
        : part,
    );
  });
  return {
    title: parts.find((part) => campusWords.test(part)) ?? "",
    subtitle:
      parts
        .find((part) => majorWords.test(part) && !campusWords.test(part))
        ?.replace(/^(jurusan|prodi|program studi|major)\s*:?\s*/i, "") ?? "",
    startMonth: period?.startMonth ?? "",
    endMonth: period?.endMonth ?? "",
    isCurrent: period?.isCurrent ?? false,
  };
}

const bullet = /^(?:[•●▪■◦‣∙·*➢✓○]|[-–o]\s)/u;

function readExperiences(lines: CvLine[]): CvItem[] {
  let bulletX = Number.POSITIVE_INFINITY;
  const rows = lines.map(({ text, x }) => {
    const isBullet = bullet.test(text);
    if (isBullet) bulletX = x;
    const period = periodIn(text);
    const isBody =
      isBullet ||
      // Sambungan poin menjorok lebih dalam daripada tanda poinnya
      x > bulletX + 1 ||
      text.length > 110 ||
      (!period && exactDatePattern.test(text));
    return { text, isBody, period: isBody ? null : period };
  });
  const starts = rows.flatMap(({ period }, index) => (period ? index : []));
  // Ada CV yang menulis tanggalnya di baris pertama, ada yang di baris kedua atau ketiga
  const above = Math.min(starts[0] ?? 0, 2);

  return starts.flatMap((index, order) => {
    const { period } = rows[index];
    if (!period) return [];
    const { rest, ...dates } = period;
    const headerFrom = above > 0 ? index - above : index + 1;
    const headerTo =
      above > 0
        ? index
        : Math.min(index + 3, starts[order + 1] ?? Number.POSITIVE_INFINITY);
    const nearby = rows.slice(Math.max(0, headerFrom), headerTo);
    const end = nearby.findIndex(({ isBody }) => isBody);
    const header =
      above > 0
        ? nearby.slice(nearby.findLastIndex(({ isBody }) => isBody) + 1)
        : nearby.slice(0, end < 0 ? undefined : end);
    const own = partsOf(rest).flatMap((part) => {
      // “IT Support, Dinas Contoh” ditulis di satu bagian
      const [role, ...place] = part.split(/,\s*/);
      return roleOfWork.test(role) && placeOfWork.test(place.join())
        ? [role, place.join(", ")]
        : part;
    });
    const after = rows
      .slice(index + 1, starts[order + 1])
      .slice(0, 4)
      .find(({ text, isBody }) => isBody || hasHome(text));
    const isNearHome = above === 0 && after?.isBody === false;
    const near = header.flatMap(({ text }) =>
      partsOf(text, isNearHome || hasHome(text)),
    );
    const names = above > 0 ? [...near, ...own] : [...own, ...near];
    const [first, ...others] = names;
    if (!first) return [];
    // “Software Engineer - Backend” bukan nama tempat
    const second =
      others.find((name) => placeOfWork.test(name)) ?? others[0] ?? "";
    const isSwapped =
      (placeOfWork.test(first) && !placeOfWork.test(second)) ||
      (!roleOfWork.test(first) && roleOfWork.test(second));
    return {
      title: isSwapped ? second : first,
      subtitle: isSwapped ? first : second,
      ...dates,
    };
  });
}

// “go”, “excel”, dan “express” juga kata biasa kalau hurufnya kecil
const ordinaryWords = /^(go|excel|spring|swift|rust|express|unity|jest|node)$/;

function readSkills(text: string, listed: string[]) {
  const words = text.match(/[\p{L}\d]+(?:\.[\p{L}\d]+|[+#])*/gu) ?? [];
  const aliases = words.flatMap((word, index) =>
    [word, `${word} ${words[index + 1]}`].flatMap((written) =>
      ordinaryWords.test(written)
        ? []
        : (skillNames.get(compact(written)) ?? []),
    ),
  );
  const known = [
    ...skillWords,
    ...listed
      .filter((skill) => skill.length > 1)
      .map((skill) => [skill, skillWord(skill)] as const),
  ].flatMap(([skill, pattern]) => (pattern.test(text) ? skillName(skill) : []));
  return [
    ...new Map(
      [...known, ...aliases].map((skill) => [skill.toLowerCase(), skill]),
    ).values(),
  ];
}

export function readCv(lines: CvLine[], listedSkills: string[]): CvResult {
  return {
    skills: readSkills(lines.map(({ text }) => text).join("\n"), listedSkills),
    education: readEducation(sectionOf(lines, "education")),
    experiences: readExperiences(sectionOf(lines, "experience")).slice(0, 20),
  };
}
