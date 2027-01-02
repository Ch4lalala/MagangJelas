import type { jobs } from "../db/schema.ts";
import { cleanLine, guessLanguage } from "../lib/job-input.ts";
import { dateInWib } from "../lib/wib.ts";

type Job = typeof jobs.$inferSelect;

export type Fields = Pick<
  Job,
  | "roleGroups"
  | "city"
  | "workMode"
  | "applicants"
  | "durationMinMonths"
  | "durationMaxMonths"
  | "payMin"
  | "payMax"
  | "payCurrency"
  | "payPeriod"
  | "closesAt"
  | "skills"
  | "sourceLanguage"
> & { evidence: { pay?: string; closesAt?: string } };

const MAX_QUOTE = 200;

const internWords =
  /(?<!\p{L})(magang|interns?|internships?|pemagangan|kerja praktik|praktik kerja)(?!\p{L})/iu;
// Di sini “intern” berarti internal, bukan magang
const internalWords =
  /(?<!\p{L})(audit|auditor|kontrol|pengendali(?:an)?|pengawas(?:an)?|komunikasi) intern(?!\p{L})/giu;

export const mentionsInternship = (text: string) =>
  internWords.test(text.replace(internalWords, ""));

const roleWords: [Job["roleGroups"][number], RegExp][] = [
  ["mobile", /\b(mobile|android|ios|flutter|react native|kotlin|swift)\b/i],
  ["game", /\b(game|unity|unreal)\b/i],
  [
    "ai_ml",
    /\b(ai|ml|machine learning|artificial intelligence|deep learning|computer vision|nlp|kecerdasan buatan)\b/i,
  ],
  ["data", /\b(data(?! entry)|business intelligence|bi analyst|database)\b/i],
  [
    "devops_cloud",
    /\b(devops|cloud|sre|site reliability|infrastructure|infrastruktur|platform engineer\w*)\b/i,
  ],
  [
    "cyber_security",
    /\b(cyber ?security|keamanan siber|information security|infosec|penetration test\w*|pentest\w*|soc analyst|security (engineer|analyst)\w*)\b/i,
  ],
  [
    "ui_ux",
    /\b(ui|ux|user (interface|experience)|product design\w*|desain(er)? produk)\b/i,
  ],
  [
    "qa",
    /\b(qa|quality assurance|software test\w*|test(er| engineer| automation)|sdet)\b/i,
  ],
  [
    "it_support",
    /\b(it (support|helpdesk|staff|operations?|infrastructure)|help ?desk|technical support|network(ing)?|jaringan|teknisi (it|komputer)|system administrator|sysadmin)\b/i,
  ],
  [
    "product",
    /\b(product (manager|management|owner|analyst)|manajer produk|scrum|system analyst|analis sistem)\b/i,
  ],
  [
    "software_engineer",
    /\b(software|programmer|developer|pengembang|front ?-?end|back ?-?end|full ?-?stack|web|php|laravel|java|javascript|golang|python|node\.?js|react(js)?|\.net|rekayasa perangkat lunak|embedded|firmware|blockchain)\b/i,
  ],
];
const otherFields =
  /\b(marketing|pemasaran|media monitoring|budget\w*|sound|music|artist|animator|sales|penjualan|hr|human (resources?|capital)|hrd|recruit\w*|rekrut\w*|talent acquisition|finance|keuangan|accounting|akuntan\w*|akuntansi|tax|pajak|legal|hukum|content|konten|social media|media sosial|copywrit\w*|graphic|grafis|video\w*|photo\w*|foto\w*|journalis\w*|jurnalis\w*|admin(istrasi|istration)?|customer (service|care|success)|public relations?|humas|business development|supply chain|logisti\w*|procurement|warehouse|gudang|mechanical|mesin|civil|sipil|chemical|kimia|apotek\w*|pharma\w*|farmasi|perawat|nurse|teacher|guru|chef|barista|hotel|architect(ure)?|arsitektur|interior|fashion|event|psikolog\w*|sekretaris|secretary|audit\w*|research(er)?|riset|operations?)\b/i;

export const roleGroupsIn = (title: string) =>
  roleWords.flatMap(([group, words]) => (words.test(title) ? group : []));

export const isOtherField = (title: string) =>
  roleGroupsIn(title).length === 0 &&
  otherFields.test(title) &&
  !/\b(it|teknologi informasi|information technology|informatika|ilmu komputer|computer science)\b/i.test(
    title,
  );

export const cities: [string, RegExp][] = [
  ["Jakarta Selatan", /jakarta selatan|south jakarta/i],
  ["Jakarta Barat", /jakarta barat|west jakarta/i],
  ["Jakarta Pusat", /jakarta pusat|central jakarta/i],
  ["Jakarta Timur", /jakarta timur|east jakarta/i],
  ["Jakarta Utara", /jakarta utara|north jakarta/i],
  ["Tangerang Selatan", /tangerang selatan|south tangerang|bsd city|bintaro/i],
  ["Yogyakarta", /yogyakarta|jogja(karta)?|sleman/i],
  ["Surakarta", /surakarta|\bsolo\b/i],
  ...[
    "Jakarta",
    "Bogor",
    "Depok",
    "Tangerang",
    "Bekasi",
    "Bandung",
    "Cimahi",
    "Cirebon",
    "Karawang",
    "Cikarang",
    "Sukabumi",
    "Tasikmalaya",
    "Serang",
    "Cilegon",
    "Semarang",
    "Salatiga",
    "Magelang",
    "Purwokerto",
    "Tegal",
    "Kudus",
    "Surabaya",
    "Sidoarjo",
    "Gresik",
    "Malang",
    "Kediri",
    "Madiun",
    "Jember",
    "Banyuwangi",
    "Denpasar",
    "Badung",
    "Mataram",
    "Kupang",
    "Medan",
    "Binjai",
    "Pekanbaru",
    "Padang",
    "Batam",
    "Jambi",
    "Palembang",
    "Bengkulu",
    "Bandar Lampung",
    "Pontianak",
    "Banjarmasin",
    "Banjarbaru",
    "Balikpapan",
    "Samarinda",
    "Makassar",
    "Manado",
    "Palu",
    "Kendari",
    "Gorontalo",
    "Ambon",
    "Jayapura",
    "Sorong",
  ].map((city): [string, RegExp] => [city, new RegExp(`\\b${city}\\b`, "i")]),
];

function citiesIn(text: string) {
  let rest = text;
  return cities.flatMap(([city, words]) => {
    if (!words.test(rest)) return [];
    // Supaya “Jakarta Selatan” tidak dihitung lagi sebagai “Jakarta”
    rest = rest.replace(new RegExp(words, "gi"), " ");
    return city;
  });
}

// Ada situs yang membuat satu halaman per kota untuk satu magang jarak jauh. Yang tersisa judul tanpa daerahnya.
export function remoteTitle(title: string) {
  if (!/\b(remote|wfh|online|daring|work from home)\b/i.test(title))
    return null;
  return cities
    .reduce(
      (text, [, words]) => text.replace(words, " "),
      title.replace(/\b(kota|kabupaten|kab)\b[^-–—|,()]*/gi, " "),
    )
    .replace(/\b(seluruh|se)?[\s-]*indonesia\b/gi, " ")
    .toLowerCase()
    .replace(/[^\p{L}\d]/gu, "");
}

// Kode seperti “(A02279)” dan kota yang sudah tertulis di kartunya
export function cleanTitle(title: string, city?: string | null) {
  const text = title
    .replace(/\s*[([]([A-Z]{1,4}[-_]?\d{4,}|\d{5,})[)\]]/g, "")
    .trim();
  const ending = [" - ", " – ", " | ", ", ", " ("]
    .map((mark) => `${mark}${city}${mark === " (" ? ")" : ""}`)
    .find((end) => text.toLowerCase().endsWith(end.toLowerCase()));
  return ending ? text.slice(0, -ending.length) : text;
}

export function cityIn(text: string) {
  const found = citiesIn(text);
  return found.length === 1 ? found[0] : null;
}

const currencies: [string, string][] = [
  ["USD", "us\\$|usd|\\$"],
  ["SGD", "s\\$|sgd"],
  ["IDR", "rp\\.?|idr"],
];
const amount = "(\\d{1,3}(?:[.,]\\d{3})+(?!\\d)|\\d+(?:[.,]\\d{1,2})?)";
const unit = "(juta|jt|million|mio|ribu|rb|k)?";

function amountOf(digits: string, unitText: string) {
  const isGrouped = /^\d{1,3}([.,]\d{3})+$/.test(digits);
  const value = Number(
    isGrouped ? digits.replace(/[.,]/g, "") : digits.replace(",", "."),
  );
  if (/^(juta|jt|million|mio)$/i.test(unitText)) return value * 1_000_000;
  return unitText ? value * 1_000 : value;
}

const payPattern = (sign: string) =>
  `(?<![\\p{L}$])(?:${sign})\\s*${amount}\\s*${unit}(?![\\p{L}\\d])(?:\\s*(?:-|–|—|~|sampai|hingga|s\\/d|to)\\s*(?:${sign})?\\s*${amount}\\s*${unit}(?![\\p{L}\\d]))?`;

export function payIn(text: string) {
  for (const [currency, sign] of currencies) {
    const [, first, firstUnit, last, lastUnit] =
      new RegExp(payPattern(sign), "iu").exec(text) ?? [];
    if (!first) continue;
    if (/\d\s*(miliar|milyar|billion|triliun|trillion)/i.test(text))
      return null;

    const payMax = last ? amountOf(last, lastUnit ?? "") : null;
    // “Rp2–3 juta” berarti 2 juta sampai 3 juta
    const payMin = amountOf(
      first,
      firstUnit ?? (last && amountOf(first, "") < 1_000 ? lastUnit : "") ?? "",
    );
    const isWhole = [payMin, payMax ?? payMin].every(
      (pay) => Number.isInteger(pay) && pay > 0 && pay <= 2_000_000_000,
    );
    if (!isWhole || (payMax !== null && payMax < payMin)) return null;
    return {
      payMin,
      payMax: payMax ?? payMin,
      payCurrency: currency,
      payPeriod: periodIn(text),
    };
  }
  return null;
}

const each = "(?:per|\\/|setiap|se|a|each)\\s*-?\\s*";

function periodIn(text: string): Job["payPeriod"] {
  if (
    new RegExp(`${each}(bulan|bln|month|mo)\\b|monthly|bulanan`, "i").test(text)
  )
    return "month";
  if (new RegExp(`${each}(jam|hour|hr)\\b|hourly`, "i").test(text))
    return "hour";
  return /\b(total|selama program|for the (whole|entire) (program|internship))\b/i.test(
    text,
  )
    ? "total"
    : null;
}

// Bayaran harian, mingguan, atau tahunan tidak punya kolomnya, jadi admin yang menghitung
export const hasOtherPeriod = (text: string) =>
  new RegExp(
    `${each}(hari|day|minggu|week|tahun|year|annum)\\b|(daily|weekly|yearly|harian|mingguan)`,
    "i",
  ).test(text);

export const months: [RegExp, number][] = [
  [/^jan/i, 1],
  [/^(feb|peb)/i, 2],
  [/^mar/i, 3],
  [/^apr/i, 4],
  [/^(may|mei)/i, 5],
  [/^jun/i, 6],
  [/^jul/i, 7],
  [/^(aug|agu|ags)/i, 8],
  [/^sep/i, 9],
  [/^(oct|okt)/i, 10],
  [/^nov/i, 11],
  [/^(dec|des)/i, 12],
];
export const monthName =
  "(jan(?:uari|uary)?|[fp]eb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|june?|juni|july?|juli|aug(?:ust)?|agu(?:stus)?|ags|sept?(?:ember)?|o[ck]t(?:ober)?|nov(?:ember)?|de[cs](?:ember)?)";

function asDate(day: number, month: number, year: number | null, now: Date) {
  const today = dateInWib(now);
  const write = (fullYear: number) => {
    const date = new Date(Date.UTC(fullYear, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
      ? date.toISOString().slice(0, 10)
      : null;
  };
  if (year) return write(year);
  // Tanpa tahun berarti tanggal terdekat yang akan datang
  const thisYear = Number(today.slice(0, 4));
  const date = write(thisYear);
  return date && date < today ? write(thisYear + 1) : date;
}

function findDates(text: string, now: Date) {
  const monthOf = (name: string) =>
    months.find(([start]) => start.test(name))?.[1] ?? 0;
  const found: { index: number; written: string; date: string | null }[] = [];
  const collect = (
    pattern: RegExp,
    read: (parts: string[]) => string | null,
  ) => {
    for (const match of text.matchAll(pattern)) {
      found.push({
        index: match.index,
        written: match[0],
        date: read(match),
      });
    }
  };
  const yearOf = (year?: string) => (year ? Number(year) : null);
  collect(/\b(20\d{2})-(\d{2})-(\d{2})/g, ([, year, month, day]) =>
    asDate(Number(day), Number(month), Number(year), now),
  );
  collect(
    /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/g,
    ([, day, month, year]) =>
      asDate(Number(day), Number(month), Number(year), now) ??
      asDate(Number(month), Number(day), Number(year), now),
  );
  collect(
    new RegExp(
      `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${monthName}\\b\\.?,?(?:\\s+(20\\d{2}))?`,
      "gi",
    ),
    ([, day, month, year]) =>
      asDate(Number(day), monthOf(month), yearOf(year), now),
  );
  collect(
    new RegExp(
      `\\b${monthName}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d{2}))?`,
      "gi",
    ),
    ([, month, day, year]) =>
      asDate(Number(day), monthOf(month), yearOf(year), now),
  );
  return found.sort((a, b) => a.index - b.index);
}

export const datesIn = (text: string, now: Date) =>
  findDates(text, now).flatMap(({ date }) => date ?? []);

// Kalimat di sekitar angkanya bisa memuat isi LinkedIn atau nama perekrut
export function figuresOnly(
  { pay, closesAt }: Fields["evidence"],
  closingDate: string | null | undefined,
  now: Date,
): Fields["evidence"] {
  const payFigure = currencies
    .map(([, sign]) =>
      new RegExp(
        `${payPattern(sign)}(?:\\s*${each}(?:bulan|bln|month|mo|jam|hour|hr|hari|day|minggu|week|tahun|year)\\b)?`,
        "iu",
      ).exec(pay ?? ""),
    )
    .find((match) => match !== null)?.[0];
  const dateFigure = findDates(closesAt ?? "", now).find(
    ({ date }) => date && date === closingDate,
  )?.written;
  return {
    ...(payFigure && { pay: payFigure }),
    ...(dateFigure && { closesAt: dateFigure }),
  };
}

const payWords =
  /\b(gaji|salary|uang saku|allowance|stipend|bayaran|dibayar|upah|kompensasi|compensation|honor(arium)?|insentif|paid|benefits?|remuneration)\b/i;
const closingWords =
  /\b(batas (akhir|waktu|pendaftaran|lamaran)|deadline|ditutup|penutupan|paling lambat|closing date|closes|apply (before|by)|berlaku (hingga|sampai)|valid (until|through)|(pendaftaran|lamaran|dibuka).{0,30}(hingga|sampai))\b/i;
const durationPattern =
  /\b(\d{1,2})(?:\s*(?:-|–|to|sampai|hingga|s\/d)\s*(\d{1,2}))?\s*-?\s*(?:bulan|months?)\b/i;

export function skillWord(skill: string) {
  const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // “Go” dan “REST” juga kata biasa, jadi hurufnya harus sama persis. “West Java” nama provinsi
  return new RegExp(
    `(?<![\\p{L}\\d])(?<!(?:west|east|central) )${escaped}(?![\\p{L}\\d])`,
    /^(Go|REST API|Excel|Spring|Swift|Rust|Express|Unity|Jest)$/.test(skill)
      ? "u"
      : "iu",
  );
}

export const skillWords = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "Kotlin",
  "Swift",
  "Go",
  "Golang",
  "PHP",
  "Ruby",
  "Rust",
  "C++",
  "C#",
  ".NET",
  "Dart",
  "Flutter",
  "React",
  "React Native",
  "Next.js",
  "Vue.js",
  "Angular",
  "Svelte",
  "Node.js",
  "Express",
  "NestJS",
  "Laravel",
  "CodeIgniter",
  "Django",
  "Flask",
  "FastAPI",
  "Spring Boot",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Bootstrap",
  "SQL",
  "MySQL",
  "PostgreSQL",
  "MongoDB",
  "Redis",
  "Firebase",
  "REST API",
  "GraphQL",
  "Git",
  "Docker",
  "Kubernetes",
  "Linux",
  "AWS",
  "Google Cloud",
  "Azure",
  "Terraform",
  "CI/CD",
  "Figma",
  "Adobe XD",
  "TensorFlow",
  "PyTorch",
  "scikit-learn",
  "Pandas",
  "Tableau",
  "Power BI",
  "Looker Studio",
  "Excel",
  "Selenium",
  "Cypress",
  "Postman",
  "Jira",
  "Unity",
  "Unreal Engine",
  "WordPress",
  "MikroTik",
  "Cisco",
  "Odoo",
].map((skill) => [skill, skillWord(skill)] as const);

export const compact = (value: string) =>
  value.toLowerCase().replace(/[^\p{L}\d+#]/gu, "");

export const skillNames = new Map([
  ...skillWords.map(([skill]) => [compact(skill), skill] as const),
  ["js", "JavaScript"],
  ["ts", "TypeScript"],
  ["golang", "Go"],
  ["node", "Node.js"],
  ["reactjs", "React"],
  ["vue", "Vue.js"],
  ["expressjs", "Express"],
  ["tailwind", "Tailwind CSS"],
  ["html5", "HTML"],
  ["css3", "CSS"],
  ["postgres", "PostgreSQL"],
  ["restapis", "REST API"],
  ["restfulapi", "REST API"],
  ["restfulapis", "REST API"],
  ["gcp", "Google Cloud"],
  ["googlecloudplatform", "Google Cloud"],
  ["k8s", "Kubernetes"],
  ["microsoftexcel", "Excel"],
]);

// “Vue 3” dan “Microsoft Azure” sama dengan Vue.js dan Azure
export const knownSkill = (skill: string) =>
  skillNames.get(compact(skill)) ??
  skillNames.get(
    compact(skill.replace(/^microsoft\s+|\s*v?\d+(?:\.\d+)*$/gi, "")),
  );

// Yang tidak dikenal tetap dipakai apa adanya
export const skillName = (skill: string) => knownSkill(skill) ?? skill;

// Kata umum untuk nama keahlian yang diterjemahkan, misalnya “Pelacakan bug” dari “log every bug”
const skillVocabulary = new Set(
  `administrasi agile ai algoritma alur analisis analitik antarmuka api aplikasi app arsitektur aset audit automation
  backend bahasa basis bisnis blackbox bug cloud coding computer configuration crud dasar dashboard data database debugging
  deployment desain design desktop dan deteksi development diagram digital documentation dokumentasi domain
  email evaluasi fitur frontend fungsional game hardware hosting identifikasi implementasi informasi infrastruktur insiden
  instalasi integrasi internet inventaris it jaringan kasus keamanan kebutuhan klien kode komponen komputer konektivitas
  konfigurasi kontrol kualitas laporan layanan learning linux log machine manajemen manual masalah mobile model monitoring
  network networking object oriented operasi optimasi otomatis otomasi pelacakan pelaporan pelatihan pemantauan pembuatan
  pemecahan pemeliharaan pemodelan pemrograman pemrosesan penanganan pencarian penelitian pengelolaan pengembangan pengguna
  pengujian pengolahan penulisan penyusunan perancangan perangkat perawatan performa permintaan persyaratan perbaikan
  platform produk programming project prompt proses prototipe prototyping proyek qa quality query rekayasa responsif review
  riset scrum script scripting security seo server siber sistem situs skenario software spesifikasi sql statistik support
  survei teknis tes testing tiket troubleshooting uji ui unit user ux versi video virtualisasi visualisasi web website wireframe
  arab belanda inggris indonesia italia jepang jerman korea mandarin melayu perancis prancis rusia spanyol thailand tionghoa vietnam`.split(
    /\s+/,
  ),
);
const contactWords =
  /(?<!\p{L})(contact|kontak|(?:meng)?hubungi|narahubung|recruiter|perekrut|hrd?|talent acquisition|hiring manager|e-?mail (?:us|me|your|ke|cv)|kirim(?:kan)?|send|whats ?app|wa|telp|telepon|reach (?:out|me|us)|pic|report(?:s|ing)? to|melapor|posted by|regards|salam|my name|nama saya|i am|i['’]m|saya)(?!\p{L})|@/iu;
const wordsIn = (text: string) => text.match(/[\p{L}\d+#]+/gu) ?? [];
const isSameStem = (one: string, other: string) =>
  one === other || (one.length >= 5 && one.slice(0, 5) === other.slice(0, 5));

// Untuk LinkedIn: setiap katanya harus kata keahlian yang umum, atau tertulis di luar kalimat yang menyebut kontak
export function isWrittenSkill(skill: string, text: string) {
  if (skillNames.has(compact(skill))) return true;
  const sentences = text.split(/\n|[;!?]|\.(?=\s|$)/);
  const contacts = new Set(
    sentences
      .filter((sentence) => contactWords.test(sentence))
      .flatMap(wordsIn)
      .filter((word) => /^\p{Lu}/u.test(word))
      .map((word) => word.toLowerCase()),
  );
  const written = sentences
    .filter((sentence) => !contactWords.test(sentence))
    .flatMap(wordsIn)
    .map((word) => word.toLowerCase());
  return wordsIn(skill.toLowerCase()).every(
    (word) =>
      skillVocabulary.has(word) ||
      skillNames.has(word) ||
      (!contacts.has(word) && written.some((other) => isSameStem(word, other))),
  );
}

const quoteAround = (line: string, index: number) =>
  line
    .slice(Math.max(0, index - 60), Math.max(0, index - 60) + MAX_QUOTE)
    .trim();

export function readFields(title: string, text: string, now: Date): Fields {
  const lines = text.split("\n").map(cleanLine).filter(Boolean);
  const evidence: Fields["evidence"] = {};

  const pays = lines.flatMap((line) => {
    const word = payWords.exec(line);
    if (!word) return [];
    const quote = quoteAround(line, word.index);
    const pay = payIn(quote);
    return pay ? { quote, pay } : [];
  });
  const [pay] = pays;
  const isPayClear =
    pay?.pay.payPeriod &&
    new Set(pays.map((found) => JSON.stringify(found.pay))).size === 1;
  if (pay) evidence.pay = pay.quote;

  const closing = lines
    .flatMap((line) => {
      const word = closingWords.exec(line);
      if (!word) return [];
      const quote = line.slice(word.index, word.index + MAX_QUOTE);
      const dates = datesIn(quote, now);
      return dates.length > 0 ? { quote, date: dates[dates.length - 1] } : [];
    })
    .at(0);
  if (closing) evidence.closesAt = closing.quote;

  const duration = lines
    .filter(
      (line) =>
        /\b(durasi|duration|periode|period|selama|magang|intern(ship)?|program)\b/i.test(
          line,
        ) && !/\b(pengalaman|experience|probation|gaji)\b/i.test(line),
    )
    .map((line) => durationPattern.exec(line))
    .find((match) => match !== null);
  const [from, to] = [
    Number(duration?.[1]),
    Number(duration?.[2] ?? duration?.[1]),
  ];
  const isDuration = from > 0 && to >= from && to <= 24;

  const placeLines = lines.filter((line) =>
    /\b(lokasi|location|penempatan|kantor|office|domisili|based in|kota)\b/i.test(
      line,
    ),
  );

  return {
    roleGroups: roleGroupsIn(title),
    city:
      cityIn(title) ?? cityIn(placeLines.join("\n")) ?? cityIn(text) ?? null,
    workMode: workModeIn(`${title}\n${text}`),
    applicants: applicantsIn(text),
    durationMinMonths: isDuration ? from : null,
    durationMaxMonths: isDuration ? to : null,
    ...(isPayClear ? pay.pay : noPay),
    closesAt: closing?.date ?? null,
    skills: skillWords.flatMap(([skill, words]) =>
      words.test(text) ? skill : [],
    ),
    sourceLanguage: guessLanguage(text),
    evidence,
  };
}

export const noPay = {
  payMin: null,
  payMax: null,
  payCurrency: null,
  payPeriod: null,
};

const applicantWords: [Job["applicants"][number], string][] = [
  [
    "student",
    "mahasiswa(\\/i|\\/mahasiswi)? (aktif|tingkat|semester|jurusan|d[34]|s1)|semester (\\d|akhir)|(active|current|final[- ]year|penultimate[- ]year|undergraduate) (\\w+ )?students?|currently (enrolled|pursuing|studying)",
  ],
  [
    "fresh_graduate",
    "(fresh|recent|new)(ly)?[- ]?grad(uate)?s?|lulusan baru|baru lulus",
  ],
];
// Misalnya “tidak menerima fresh graduate”
const refusal = "(?<!\\b(tidak|bukan|not|no)\\b[^.,;!?\\n]{0,30})";

export const applicantsIn = (text: string) =>
  applicantWords.flatMap(([applicant, words]) =>
    new RegExp(`${refusal}\\b(${words})\\b`, "i").test(text) ? applicant : [],
  );

export function workModeIn(text: string): Job["workMode"] {
  const modes = (
    [
      ["hybrid", /\b(hybrid|hibrida)\b/i],
      ["wfh_id", /\b(remote|wfh|work from home|kerja dari rumah)\b/i],
      [
        "wfo",
        /\b(wfo|on-?site|on site|work from office|kerja di kantor|full office)\b/i,
      ],
    ] as const
  ).filter(([, words]) => words.test(text));
  return modes.length === 1 ? modes[0][0] : "unknown";
}
