import {
  cities,
  cityIn,
  compact,
  knownSkill,
  monthName,
  months,
  skillName,
  skillNames,
  skillWord,
  skillWords,
} from "../worker/read-text.ts";
import { type Heading, headingOf, isPersonal } from "./cv-headings.ts";
import { type DatedKind, emptyCvItem } from "./profile.ts";

export type CvLine = {
  // Bagian yang terpisah jarak lebar di satu baris dipisah dengan tab
  text: string;
  x: number;
  endX?: number;
  size?: number;
  // Huruf dan ukurannya, untuk mengenali judul
  style?: string;
  isNewColumn?: boolean;
};

export type CvItem = {
  kind: DatedKind | "summary" | "language" | "custom";
  section: string;
  title: string;
  subtitle: string;
  location: string;
  url: string;
  gpa: string;
  startMonth: string;
  endMonth: string;
  isCurrent: boolean;
  bullets: string[];
  // Waktu yang tertulis di CV, kalau bulannya tidak ada
  writtenPeriod: string;
};

export type CvResult = {
  skills: string[];
  items: CvItem[];
  // Teks yang tidak jelas masuk bagian mana. Hanya ditampilkan, tidak pernah disimpan
  unclear: { heading: string; lines: string[] }[];
};

export const bullet = /^(?:[•●▪■□◦‣∙·*➢➤►▶✓✔○❖♦◆\uf000-\uf0ff]|[-–—o]\s)/u;

const monthPattern = `(?:\\d{1,2} )?${monthName}\\.?,?\\s*(?:((?:19|20)\\d{2})|['’](\\d{2}))?|(?:\\d{1,2}[/.])?(0?[1-9]|1[0-2])\\s?[/.]\\s?((?:19|20)\\d{2})|((?:19|20)\\d{2})`;
const nowPattern =
  "sekarang|saat ini|kini|present|now|current(?:ly)?|today|ongoing";
// Tanda hubung dari sebagian LaTeX hilang saat dibaca: “Sep 2023 Mar 2024”
const datePattern = new RegExp(
  `(?<![\\p{L}\\d])\\(?(?:${monthPattern})(?:(?:\\s*(?:-|–|—|−|~|s\\.?\\/?d\\.?|sampai|hingga|to|until)\\s*|\\s+(?=present|sekarang|${monthName.replace("(", "(?:")}))(?:(${nowPattern})|${monthPattern}))?\\)?(?![\\p{L}\\d])`,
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

function periodIn(text: string, isAnyDate = false) {
  const match = datePattern.exec(text);
  if (!match) return null;
  const [written, ...parts] = match;
  const now = parts[6];
  const end = readMonth(parts.slice(7));
  // “Jan – Jun 2026” menulis tahunnya sekali
  const start = readMonth(parts.slice(0, 6), end.year);
  if (!start.year) return null;
  // Satu tanggal lengkap adalah tanggal lahir atau tanggal surat, bukan masa kerja
  if (!isAnyDate && !now && !end.year && exactDatePattern.test(text)) {
    return null;
  }
  const write = ({ month, year }: typeof start) =>
    month && year ? `${year}-${String(month).padStart(2, "0")}` : "";
  const startMonth = write(start);
  const endMonth = write(end);
  return {
    rest: text.replace(written, "\t"),
    dates: {
      startMonth,
      endMonth,
      isCurrent: Boolean(now),
      writtenPeriod:
        startMonth && (endMonth || !end.year)
          ? ""
          : written.replace(/[()]/g, ""),
    },
  };
}

// Nomor HP dikenali dari banyaknya angka, karena pemisahnya bisa strip panjang, garis miring, atau titik.
// Perum Bulog dan sejenisnya nama perusahaan, bukan perumahan
const phoneLabel = String.raw`(?<!\p{L})(?:telp|telepon|tel|phone|mobile|hp|wa|whatsapp)(?!\p{L})[\s.:/]*(?:(?:rumah|home)[\s.:/]*)?`;
// Nomor rumah tanpa kode area hanya tujuh angka, jadi dikenali dari labelnya
const phonePattern = String.raw`(?:${phoneLabel})*([(+]*\d(?:[^\p{L}\d\t]{0,4}\d){7,}\)?)|(?:${phoneLabel})+([(+]*\d(?:[^\p{L}\d\t]{0,4}\d){4,}\)?)`;
// “Dinas Kominfo Kabupaten Contoh” nama tempat kerja, bukan alamat
const officePattern = String.raw`(?<!(?<!\p{L})(?:dinas|badan|kantor|pemerintah|rsud|kecamatan)(?!\p{L})[^\t|·,;]*)`;
const homePattern = String.raw`\S+@\S+|${phonePattern}|(?<!\d)\d{5}(?!\d)|(?<!\p{L})(?:perum(?! (?:bulog|peruri|damri|perhutani|perumnas|lkbn|jasa tirta))|perumahan|komplek|kompleks|kavling|dusun|dsn|rt|rw|kode pos)(?!\p{L}).*|${officePattern}(?<!\p{L})(?:kec(?:amatan)?|kel(?:urahan)?|kab(?:upaten)?)(?!\p{L}).*|(?<!\p{L})(?:alamat|address|domisili|domicile|tempat tinggal)(?: \p{L}+)?\s*[:\t].*|^[^\p{L}\d]*(?:alamat|domisili)(?!\p{L}).*`;
const contactPattern = new RegExp(
  String.raw`${homePattern}|(?:https?:\/\/|www\.)\S+|(?<!\p{L})(?:jl|jln|jalan|gg|gang|no\.?\s*\d+)(?!\p{L}).*`,
  "giu",
);
const hasHome = (text: string) => new RegExp(homePattern, "iu").test(text);
const addressWords =
  /(?<!\p{L})(?:desa|ds|dukuh|dk|kampung|kp|nagari|banjar|puri|graha|griya|blok|block|asrama|kost?|apartemen|apartment|rusun\p{L}*|cluster|villa|residence|regency|estate|street|avenue|road)(?!\p{L})/iu;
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
  /(?<!\p{L})(pt|cv|tbk|inc|ltd|llc|corp|universit(?:as|y)|institut|politeknik|institute|bank|dinas|kementerian|badan|yayasan|himpunan|studio|lab(?:oratorium)?|company|kantor|pemerintah|group|startup|club|community|komunitas)(?!\p{L})/iu;
const roleOfWork =
  /(?<!\p{L})(interns?|internship|magang|praktik kerja|kerja praktik|pkl|developer|engineer|programmer|asisten|assistant|staff?|analyst|analis|designer|desainer|freelancer?|tester|qa|admin|manager|lead|mentor|tutor|teknisi|technician|support|specialist|officer|frontend|front-end|backend|back-end|full-?stack)(?!\p{L})/iu;

const isWork = (text: string) =>
  placeOfWork.test(text) || roleOfWork.test(text);

// Angka panjang yang bukan nomor HP: “1.200.000 baris” atau “01/01/2025”
const plainNumber =
  /^(?:\d{1,3}(?:[.,]\d{3})+|\d{1,2}([/.-])\d{1,2}\1\d{4}|\d{4}-\d{2}-\d{2}|(?:19|20)\d{2})$/;
const streetPattern =
  /(?<!\p{L})(?:[Jj](?:l|ln|L|LN)(?:\.|\s)|(?:Jalan|JALAN|Gang|GANG|Gg\.)\s+\p{Lu}|(?:RT|RW|Rt|Rw)[\s.]*\d|[Pp]erum(?:ahan)?\s+\p{Lu}|[Kk]ompleks?\s+\p{Lu}|(?:[Aa]lamat|[Aa]ddress|[Dd]omisili|[Kk]ode [Pp]os)\s*:).*/u;

// Untuk kalimat, yang dibuang hanya kontak dan alamatnya
const withoutContact = (text: string) =>
  text
    .replace(/\S+@\S+/g, "")
    .replace(new RegExp(phonePattern, "giu"), (written, long, short) =>
      (long ?? short)
        .split(/\s+(?:[-–—]\s+)?|[–—]/)
        .every((part: string) => plainNumber.test(part))
        ? written
        : "",
    )
    .replace(streetPattern, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s|,;:–—-]+|[\s|,;:–—(-]+$/g, "")
    .trim();

type Section = {
  heading: Heading | null;
  lines: CvLine[];
  // Tepi kanan kolomnya
  right: number;
};

type Row = {
  text: string;
  x: number;
  style: string;
  isBullet: boolean;
  isLong: boolean;
};

const LONG_TEXT = 110;

// Kalimat penjelasan diawali kata kerja, atau berisi kata sambung. Yang bukan bisa jadi potongan alamat
const verbPattern =
  /^(?:(?:me[mnlrywg]|ber|di|ter)\p{Ll}{3,}|\p{L}{2,}(?:ed|ing)|built|led|wrote|made|won|ran|taught|cut|held|kept|gave|grew|sold|set|got|took)(?!\p{L})/iu;
const connectorPattern =
  /(?<!\p{L})(?:dan|dengan|untuk|yang|oleh|sebagai|menjadi|dari|dalam|and|with|for|the|to|of|by|from|using)(?!\p{L})/u;
const homeWords =
  /^[^\p{L}]*(?:rumah|asal|home|telp|hp|wa)(?!\p{L})|(?<!\p{L})(?:tinggal di|lives? in|living in)(?!\p{L})/iu;
const isSentence = (text: string) =>
  !homeWords.test(text) &&
  (connectorPattern.test(text) ||
    (text.match(/\s\p{Ll}{3,}/gu)?.length ?? 0) >
      (text.endsWith(".") ? 1 : 2) ||
    (verbPattern.test(text) &&
      (/\s\p{Ll}{3,}/u.test(text) || readSkills(text, []).length > 0)));

const isPoint = (text: string) =>
  isSentence(text) ||
  (!homeWords.test(text) && (isWork(text) || readSkills(text, []).length > 0));

// “Permata Indah D-12” atau “Karang Tengah 14, Wonosari, Gunungkidul”
const isLikeAddress = (text: string) =>
  !isWork(text) &&
  !schoolWords.test(text) &&
  readSkills(text, []).length === 0 &&
  !/^(?:juara|peringkat|kelompok|kelas|angkatan|batch|level|top|rank)(?!\p{L})/iu.test(
    text,
  ) &&
  /(?<![\p{L}\d])[A-Z]{1,2}[-. ]?\d{1,3}(?:\/\d+)?(?![\p{L}\d])|^\p{Lu}\p{L}+(?: \p{L}+){0,3} \d{1,3}(?:,| \p{Lu}|$)|,.+,/u.test(
    text,
  );

// Kalimat yang terpotong di tepi kanan disambung lagi
function joinWrapped({ lines, right }: Section): Row[] {
  const rows: Row[] = [];
  let bulletX = Number.POSITIVE_INFINITY;
  let last: CvLine | undefined;
  for (const line of lines) {
    const { text, x, endX = 0, style = "" } = line;
    const row = rows.at(-1);
    const isBullet = bullet.test(text);
    const isCut =
      last?.style === line.style && /\p{Ll}-$/u.test(last?.text ?? "");
    const isFull =
      !verbPattern.test(/^\p{Lu}/u.test(text) ? text : "") &&
      last?.endX &&
      last.style === line.style &&
      !last.text.includes("\t") &&
      !periodIn(last.text) &&
      !periodIn(text) &&
      !/^[^:]{2,30}:/.test(text) &&
      Math.abs(x - (row?.isBullet ? x : last.x)) < 3 &&
      last.endX + (text.split(" ")[0].length + 1) * ((endX - x) / text.length) >
        right;
    // Sambungan poin menjorok lebih dalam daripada tanda poinnya
    if (
      row &&
      !isBullet &&
      (x > bulletX + 1 || isFull || (isCut && /^\p{Ll}/u.test(text)))
    ) {
      row.text = /\p{Ll}-$/u.test(row.text)
        ? row.text.slice(0, -1) + text
        : `${row.text} ${text}`;
      row.isLong = row.text.length > LONG_TEXT || !periodIn(row.text);
    } else {
      bulletX = isBullet ? x : Number.POSITIVE_INFINITY;
      rows.push({
        text: isBullet ? text.replace(bullet, "").trim() : text,
        x,
        style,
        isBullet,
        isLong: text.length > LONG_TEXT,
      });
    }
    last = line;
  }
  return rows.filter(({ text }) => text);
}

const cityOf = (text: string) =>
  text
    .split(/\t|[|•·()–—]|\s-\s|,/)
    .flatMap((piece) => (isPlace(piece) ? (cityIn(piece) ?? []) : []))[0] ?? "";

const urlPattern =
  /(?:https?:\/\/|www\.|(?:github|gitlab|behance|figma)\.\w+\/)[^\s|,()]+/i;

function partsOf(
  text: string,
  isNearHome = hasHome(text),
  isProjectName = false,
) {
  const pieces = text
    .replace(contactPattern, "\t")
    .split(/(,\s*|\t|\s[|•·–—-]\s)/);
  const address = pieces.findIndex(
    (piece, index) =>
      addressWords.test(piece) &&
      !isWork(piece) &&
      // “Kost Finder” nama aplikasi, bukan alamat kos
      !(isProjectName && index === 0 && !/\d/.test(text)),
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
const schoolWords =
  /(?<!\p{L})(sm[akp]n?|man|high school|vocational|sekolah menengah|madrasah)(?!\p{L})/iu;
const gradePattern =
  /(?<!\p{L})(?:ipk|gpa|cgpa)(?!\p{L})[^\d\t]*([\d.,]*\d)(?:\s*(?:\/|dari|of|out of)\s*[\d.,]*\d)?/iu;
const organizationWords =
  /(?<!\p{L})(himpunan|organisasi|organi[sz]ation|bem|dpm|ukm|unit kegiatan|ikatan|persatuan|senat|osis|kepanitiaan|panitia|committee|association|society|club|klub|komunitas|community|student (?:union|council|board|executive))(?!\p{L})/iu;

// Tempat tinggal sering ditulis tanpa kata “alamat”, tetapi bersebelahan dengan nomor HP atau tanggal lahir
const isHomeRow = ({ text, isBullet }: Row) =>
  !isBullet &&
  (hasHome(periodIn(text)?.rest ?? text) ||
    (exactDatePattern.test(text) && !periodIn(text)));

function isNearHome(rows: Row[], index: number) {
  const row = rows[index];
  if (row.isBullet) return false;
  if (isHomeRow(row)) return true;
  if (index > 0 && isHomeRow(rows[index - 1])) {
    // Yang menjorok di bawahnya adalah penjelasan, bukan lanjutan alamat
    return row.x <= rows[index - 1].x + 8;
  }
  const after = rows.slice(index + 1).findIndex(({ isBullet }) => isBullet);
  return (
    index > 0 &&
    rows
      .slice(index + 1, after < 0 ? undefined : index + 1 + after)
      .slice(0, 2)
      .some(isHomeRow)
  );
}

// Baris pertama tiap isi dikenali dari hurufnya yang berbeda, atau dari letak tanggalnya
function startsOf(rows: Row[], isDated: (row: Row) => boolean) {
  const [first] = rows;
  const indexes = (isStart: (row: Row, index: number) => boolean) =>
    rows.flatMap((row, index) => (isStart(row, index) ? index : []));
  const isBody = (row?: Row) => !row || row.isBullet || row.isLong;
  if (first.isBullet) {
    return indexes(({ isBullet, x }) => isBullet && x <= first.x + 2);
  }
  const lengths = new Map<string, number>();
  for (const { style, text } of rows) {
    lengths.set(style, (lengths.get(style) ?? 0) + text.length);
  }
  const [bodyStyle] = [...lengths].toSorted((a, b) => b[1] - a[1])[0];
  const dated = indexes((row) => !isBody(row) && isDated(row));

  if (first.style !== bodyStyle) {
    const starts = indexes(
      (row, index) =>
        !isBody(row) &&
        row.style === first.style &&
        (isBody(rows[index - 1]) ||
          rows[index - 1].style !== first.style ||
          (isDated(rows[index - 1]) && isDated(row))),
    );
    // Dua posisi di tempat yang sama: tempatnya ditulis sekali, tanggalnya dua kali
    const extra = dated.filter((index) => {
      const start = starts.findLast((other) => other <= index) ?? 0;
      const between = rows.slice(start, index);
      return between.some(isDated) && between.some(isBody);
    });
    return [...new Set([...starts, ...extra])].toSorted((a, b) => a - b);
  }
  if (dated.length > 0) {
    // Ada CV yang menulis tanggalnya di baris pertama, ada yang di baris kedua atau ketiga
    const above = Math.min(dated[0], 2);
    const starts = dated.map((index, order) => {
      const from = Math.max(
        index - above,
        order > 0 ? dated[order - 1] + 1 : 0,
      );
      const body = rows.slice(from, index).findLastIndex(isBody);
      return from + body + 1;
    });
    // Proyek tanpa tanggal di antara yang bertanggal: judulnya diapit poin atau baris yang menjorok
    const undated = indexes(
      (row, index) =>
        !isBody(row) &&
        !isDated(row) &&
        [rows[index - 1], rows[index + 1]].every(
          (other) => other && (other.isBullet || other.x > row.x + 8),
        ),
    );
    return [...new Set([0, ...starts.slice(1), ...undated])].toSorted(
      (a, b) => a - b,
    );
  }
  if (rows.some(isBody)) {
    return indexes((row, index) => !isBody(row) && isBody(rows[index - 1]));
  }
  return rows.map((_, index) => index);
}

type Parsed = { item: CvItem; rest: string[] };

function readEntry(
  rows: Row[],
  kind: Exclude<DatedKind, "education"> | "custom",
): Parsed {
  const needed = kind === "project" ? 1 : 2;
  const isAnyDate = kind === "custom";
  const names: string[] = [];
  const own: string[] = [];
  // Yang bersebelahan dengan nomor HP bisa jadi alamat, jadi tidak ikut diisi
  const rest: string[] = [];
  let period: ReturnType<typeof periodIn> = null;
  let location = "";
  let url = "";
  let index = 0;
  // Di tabel, tanggalnya di kolom kiri dan isinya di kolom kanan
  const isDateFirst = /^\s*\t/.test(periodIn(rows[0].text)?.rest ?? "");
  for (; index < rows.length; index++) {
    const row = rows[index];
    const isNear = isNearHome(rows, index);
    const found = periodIn(row.text, isAnyDate);
    if (index > 0) {
      const isPending = rows
        .slice(index)
        .some(
          ({ text, isBullet, isLong }) =>
            !isBullet && !isLong && periodIn(text, isAnyDate),
        );
      const isComplete = names.length >= needed && (period || !isPending);
      const isSentence =
        /[.;]$/.test(row.text) ||
        row.text.replace(contactPattern, "").length > 70;
      if (row.isBullet || row.isLong || (period && found)) break;
      // “Software Engineer - Backend” sudah dua nama, tetapi tempatnya baru ada di baris berikutnya
      const isMissingPlace =
        kind === "experience" &&
        placeOfWork.test(row.text) &&
        !names.some((name) => placeOfWork.test(name));
      if (
        isComplete &&
        !isMissingPlace &&
        !isPlace(row.text.replace(urlPattern, ""))
      ) {
        break;
      }
      if (period && (isSentence || (!isDateFirst && row.x > rows[0].x + 8))) {
        break;
      }
    }
    url ||= urlPattern.exec(row.text)?.[0] ?? "";
    const text = (found?.rest ?? row.text).replace(urlPattern, "\t");
    if (!isNear && !isLikeAddress(text)) location ||= cityOf(text);
    const parts = partsOf(text, isNear, kind === "project" && index === 0);
    for (const part of parts) {
      if (names.length > 0 && isLikeAddress(part)) rest.push(part);
      else names.push(part);
    }
    if (isNear && parts.length === 0) rest.push(text);
    if (found) own.push(...parts);
    period ??= found;
  }

  const bullets = rows.slice(index).flatMap((row, order) => {
    const isLeak = !row.isBullet && isNearHome(rows, index + order);
    // Kolom di sebelahnya bisa ikut terbaca di baris yang sama
    return row.text.split("\t").flatMap((part, place) => {
      const text = withoutContact(part);
      const isOwn = row.isBullet || (!isDateFirst && row.x > rows[0].x + 8);
      const isSure =
        place === 0 && isOwn && !isLeak
          ? isPoint(text) || !(isLikeAddress(text) || isPlace(text))
          : isPoint(text) && (!isLeak || (isWork(text) && !isHomeRow(row)));
      if (isSure) return text || [];
      rest.push(text);
      return [];
    });
  });
  const pointsOf = (extra: string[]) => {
    const text = extra.join(", ");
    if (!text || isPoint(text)) return text ? [text, ...bullets] : bullets;
    rest.unshift(...extra);
    return bullets;
  };
  const item = { ...emptyCvItem, kind, location, ...period?.dates };
  if (names.length === 1 && kind !== "project") {
    // “IT Support, Dinas Contoh” ditulis di satu bagian
    const [role, ...place] = names[0].split(/,\s*/);
    const isSplit =
      kind === "custom"
        ? place.length === 1 &&
          (period !== null || placeOfWork.test(place.join()))
        : roleOfWork.test(role) && placeOfWork.test(place.join());
    if (isSplit) names.splice(0, 1, role, place.join(", "));
  }
  if (kind === "custom" && names.length === 0) return { item, rest };
  if (kind === "project" || kind === "custom") {
    const [title = "", ...others] = names;
    const subtitle = kind === "custom" ? (others.shift() ?? "") : "";
    return {
      item: {
        ...item,
        title,
        subtitle,
        location: "",
        url: kind === "project" ? url : "",
        bullets: pointsOf(others),
      },
      rest,
    };
  }

  const [first = "", ...others] = names;
  // “Software Engineer - Backend” bukan nama tempat
  const place = others.find((name) => placeOfWork.test(name)) ?? others[0];
  // Kota yang tidak ada di daftar bukan nama posisi
  const second =
    ([first, place].some((name = "") => roleOfWork.test(name))
      ? place
      : (others.find((name) => roleOfWork.test(name)) ?? place)) ?? "";
  const isSwapped =
    (!(roleOfWork.test(first) && !roleOfWork.test(second)) &&
      placeOfWork.test(first) &&
      !placeOfWork.test(second) &&
      second !== "") ||
    (!roleOfWork.test(first) && roleOfWork.test(second));
  const extra = others.filter((name) => name !== second);
  return {
    item: {
      ...item,
      title: isSwapped ? second : first,
      subtitle: isSwapped ? first : second,
      bullets: pointsOf(extra),
    },
    rest,
  };
}

function groupsOf(rows: Row[], starts: number[]) {
  return starts.map((start, order) => rows.slice(start, starts[order + 1]));
}

function readEducation(rows: Row[]): Parsed[] {
  const isSchool = ({ text, isBullet, isLong }: Row) =>
    !isBullet && !isLong && (campusWords.test(text) || schoolWords.test(text));
  const schools = rows.flatMap((row, index) => (isSchool(row) ? index : []));
  if (schools.length === 0) return [];
  const above = Math.min(schools[0], 2);
  const starts = [
    0,
    ...schools
      .slice(1)
      .map((index, order) => Math.max(index - above, schools[order] + 1)),
  ];
  return groupsOf(rows, starts).map((group) => {
    const isHeader = (row: Row, index: number) =>
      !row.isBullet && !row.isLong && index <= above + 4;
    const header = group.filter(isHeader);
    const body = group.filter((row, index) => !isHeader(row, index));
    const gpa = group
      .map(({ text }) => gradePattern.exec(text)?.[1] ?? "")
      .find((found) => /^[0-4]([.,]\d{1,2})?$/.test(found));
    const texts = header.map(({ text }) => text.replace(gradePattern, "\t"));
    const period = texts.map((text) => periodIn(text)).find(Boolean);
    const parts = texts.flatMap((text) =>
      partsOf(periodIn(text)?.rest ?? text, false).flatMap((part) =>
        // “S1 Informatika, Universitas Rekaan” ditulis di satu bagian
        campusWords.test(part) && majorWords.test(part.replace(campusWords, ""))
          ? part.split(/,\s*/)
          : part,
      ),
    );
    const title =
      parts.find((part) => campusWords.test(part)) ??
      parts.find((part) => schoolWords.test(part)) ??
      "";
    const others = parts.filter((part) => part !== title);
    const subtitle =
      others.find((part) => majorWords.test(part)) ??
      others.find((part) => part.length <= 60) ??
      "";
    return {
      item: {
        ...emptyCvItem,
        kind: "education",
        title,
        subtitle: subtitle.replace(
          /^(jurusan|prodi|program studi|major)\s*:?\s*/i,
          "",
        ),
        location:
          texts
            .filter((text) => !isLikeAddress(text))
            .map(cityOf)
            .find(Boolean) ?? "",
        gpa: gpa?.replace(".", ",") ?? "",
        ...period?.dates,
      },
      // Pendidikan di profil tidak punya kolom penjelasan
      rest: [
        ...others.filter((part) => part !== subtitle),
        ...body.map(({ text }) => text.replace(gradePattern, "")),
      ],
    };
  });
}

const languages: [string, RegExp][] = Object.entries({
  Indonesia: "indonesian?",
  Inggris: "inggris|english",
  Jepang: "jepang|japanese",
  Mandarin: "mandarin|chinese|tionghoa",
  Korea: "korean?",
  Arab: "arab(?:ic)?",
  Jerman: "jerman|german",
  Prancis: "p(?:e)?rancis|french",
  Spanyol: "spanyol|spanish",
  Belanda: "belanda|dutch",
  Rusia: "rusia|russian",
  Italia: "italian?",
  Portugis: "portugis|portuguese",
  Melayu: "melayu|malay",
  Jawa: "jawa(?! (?:barat|timur|tengah))|javanese",
  Sunda: "sunda|sundanese",
  Bali: "bali(?:nese)?",
  Batak: "batak",
  Minang: "minang(?:kabau)?",
  Madura: "madura",
  Bugis: "bugis",
}).map(([name, words]) => [
  name,
  new RegExp(
    `(?<!\\p{L})(?:bahasa\\s+)?(?:${words})(?!\\p{L})(?:\\s+language)?`,
    "iu",
  ),
]);

const levelTerms = new Set(
  "aktif pasif mahir menengah dasar pemula lanjut lanjutan ahli fasih lancar sangat baik cukup sedang kurang tinggi penutur asli bahasa ibu utama sehari hari harian percakapan lisan tulis tulisan menulis membaca berbicara mendengar mendengarkan tingkat skor nilai tes profesional secara dan atau active passive native bilingual mother tongue first second language speaker fluent fluency proficient proficiency professional working full limited elementary basic beginner novice upper lower pre intermediate advanced expert conversational conversation business level good very excellent fair daily spoken written oral reading writing speaking listening score test band and or in toefl ielts toeic itp ibt pbt cbt eprt duolingo jlpt hsk topik cefr delf dele goethe a1 a2 b1 b2 c1 c2 n1 n2 n3 n4 n5".split(
    " ",
  ),
);

// Nomor HP dan alamat bisa sebaris dengan nama bahasa, jadi hanya kata tingkat yang dikenal yang diambil
function readLevel(text: string) {
  const isLevel = (piece: string) =>
    /\p{L}/u.test(piece) &&
    piece.replace(/(?:19|20)\d{2}|\D/g, "").length < 5 &&
    (piece.toLowerCase().match(/[\p{L}\d]+/gu) ?? []).every(
      (word) => levelTerms.has(word) || /^\d+$/.test(word),
    );
  const pieces = text
    .split(/[\t|•·,;)]|\s[-–—]\s/)
    .flatMap((piece) => (isLevel(piece) ? piece : piece.split("(")))
    .map((piece) =>
      piece
        .replace(/^[^\p{L}\d]+|[^\p{L}\d+%]+$/gu, "")
        .replace(/(?:^|\s)(?:dan|and)$/i, "")
        .replace(/\s+/g, " "),
    )
    .filter(Boolean);
  return {
    level: pieces
      .filter(isLevel)
      .map((piece) => piece.replace(/\([^)]*$/, "$&)"))
      .join(", "),
    rest: pieces.filter((piece) => !isLevel(piece)),
  };
}

function readLanguages(written: string) {
  const text = written
    .split(/[\t|•·]/)
    .map(withoutContact)
    .join("\t");
  const found = languages
    .flatMap(([name, words]) => {
      const match = words.exec(text);
      // “Denpasar, Bali” alamat, bukan bahasa Bali
      const before = text.slice(0, match?.index).split("\t").at(-1) ?? "";
      return match && !cityIn(before)
        ? { name, index: match.index, end: match.index + match[0].length }
        : [];
    })
    .toSorted((one, other) => one.index - other.index);
  if (found.length === 0) return { items: [], rest: [] };
  const intro = text.slice(0, found[0].index).replace(/^\d{1,2}[.)]\s/, "");
  const levels = found.map(({ end }, order) =>
    readLevel(text.slice(end, found[order + 1]?.index)),
  );
  // “Fluent English” menulis kemampuannya di depan
  const before = readLevel(intro);
  const isIntroLevel =
    !headingOf(intro.trim()) && !levels[0].level && before.rest.length === 0;
  if (isIntroLevel) levels[0].level = before.level;
  return {
    items: found.map(({ name }, order) => ({
      ...emptyCvItem,
      kind: "language" as const,
      title: name,
      subtitle: levels[order].level,
    })),
    rest: [
      ...(isIntroLevel || headingOf(intro.trim()) ? [] : [intro]),
      ...levels.flatMap(({ rest }) => rest),
    ],
  };
}

// Hanya kalau seluruh tulisannya bahasa, jadi “Sastra Inggris” bukan bahasa
export function languagesIn(text: string) {
  const { items, rest } = readLanguages(text);
  return items.length > 0 && !/\p{L}/u.test(rest.join("")) ? items : null;
}

const levelWords =
  /(?<!\p{L})(?:mahir|menengah|dasar|pemula|lanjutan|ahli|fasih|beginner|basic|intermediate|advanced|expert|proficient|fluent|familiar|\d{1,3}\s?%)(?!\p{L})/giu;

const isLikeHome = (text: string) =>
  isLikeAddress(text) ||
  homeWords.test(text) ||
  addressWords.test(text) ||
  cityIn(text) !== null ||
  (/\p{L}/u.test(text) && isPlace(text)) ||
  exactDatePattern.test(text);

// Yang ditulis di bagian Keahlian tetap keahlian, walaupun tidak ada di daftar
function readSkillList(text: string, listed: string[], isMixed: boolean) {
  const skills: string[] = [];
  const unclear: string[] = [];
  const languages: CvItem[] = [];
  const list = text.replace(/^[^:,;]{2,40}:\s*/, "");
  const pieces = list
    .split(/[,;•·|\t](?![^()]*\))/)
    .flatMap((piece) =>
      /^\s*C\/C\+\+/.test(piece) ? piece.split("/") : piece,
    );
  for (const piece of pieces) {
    // “Bandung, Indonesia” alamat, bukan bahasa
    const spoken =
      isMixed && !/bahasa|language/i.test(piece) ? null : languagesIn(piece);
    if (spoken) {
      languages.push(...spoken);
      continue;
    }
    const written = withoutContact(
      piece
        .replace(levelWords, " ")
        .replace(/\(\s*\)/g, "")
        .replace(/[\s:–—-]+$/, ""),
    ).replace(/^(?:dan|and|&|menguasai|mampu|bisa)\s+|\.$/gi, "");
    if (!written) continue;
    const known = readSkills(written, listed);
    const rest = known
      .reduce((left, skill) => left.replace(skillWord(skill), " "), written)
      .replace(/(?<!\p{L})(?:dan|and|js|css)(?!\p{L})/giu, "");
    const same = knownSkill(written);
    if (same) skills.push(same);
    else if (known.length > 0 && !/\p{L}/u.test(rest)) skills.push(...known);
    else if (
      !isMixed &&
      /\p{L}/u.test(written) &&
      written.length <= 40 &&
      written.split(" ").length <= 5
    ) {
      skills.push(written);
    } else {
      skills.push(...known);
      unclear.push(written);
    }
  }
  return { skills, languages, unclear };
}

// “go”, “excel”, dan “express” juga kata biasa kalau hurufnya kecil
const ordinaryWords = /^(go|excel|spring|swift|rust|express|unity|jest|node)$/;

function readSkills(written: string, listed: string[]) {
  // “East Java” bukan bahasa Java
  const text = written.replace(placeWords, " ");
  const words = text.match(/[\p{L}\d]+(?:\.[\p{L}\d]+|[+#])*/gu) ?? [];
  const aliases = words.flatMap((word, index) =>
    [word, `${word} ${words[index + 1]}`].flatMap((name) =>
      ordinaryWords.test(name) ? [] : (skillNames.get(compact(name)) ?? []),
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

const notSection =
  /(?<!\p{L})(?:alamat|address|domisili|domicile|refer\p{L}*)(?!\p{L})/iu;

// Judul bagian punya huruf dan ukuran yang sama. Dari situ “Leadership” di daftar keahlian
// bisa dibedakan dari judul, dan judul yang tidak ada di daftar tetap dikenali sebagai judul
function sectionsOf(lines: CvLine[], nameLine: CvLine): Section[] {
  const isHeading = (line: CvLine) =>
    !bullet.test(line.text) && headingOf(line.text) !== null;
  const counts = new Map<string | undefined, number>();
  for (const { style } of lines.filter(isHeading)) {
    counts.set(style, (counts.get(style) ?? 0) + 1);
  }
  const [style, count] = [...counts].toSorted((a, b) => b[1] - a[1])[0] ?? [
    undefined,
    0,
  ];
  const isAlwaysHeading =
    count >= 3 &&
    count / lines.filter((line) => line.style === style).length >= 0.5;

  const sections: Section[] = [];
  let right = 0;
  // Nama proyek tepat di bawah “Projects” juga bisa bergaya judul, dan itu bukan bagian baru
  let isNested = true;
  const open = (heading: Heading | null, own: CvLine[] = []) =>
    sections.push({ heading, lines: own, right });

  for (const [index, line] of lines.entries()) {
    const { text } = line;
    if (index === 0 || line.isNewColumn) {
      const next = lines.findIndex(
        ({ isNewColumn }, other) => other > index && isNewColumn,
      );
      const column = lines.slice(index, next < 0 ? undefined : next);
      right = Math.max(...column.map(({ endX = 0 }) => endX));
      open(null);
      isNested = index === 0;
    }
    if (pageLabel.test(text)) continue;
    if (isPersonal(text)) open({ kinds: ["contact"], name: "" }, [line]);
    else if (isHeading(line) && (count < 2 || line.style === style)) {
      open(headingOf(text));
      isNested = false;
    } else if (
      isAlwaysHeading &&
      line.style === style &&
      !/[\t\d]/.test(text) &&
      text.split(" ").length <= 5
    ) {
      const above = sections.at(-1);
      isNested ||= Boolean(above?.heading) && above?.lines.length === 0;
      const isOwnSection =
        !isNested &&
        text !== nameLine.text &&
        !isWork(text) &&
        !isPlace(text) &&
        !notSection.test(text);
      open({ kinds: [isOwnSection ? "custom" : "other"], name: text });
    } else sections.at(-1)?.lines.push(line);
  }
  return sections;
}

// Nomor halaman dan judul dokumennya
const pageLabel =
  /^(?:(?:(?:page|halaman|hal\.?)\s*)?\d{1,2}(?:\s*(?:of|dari|\/)\s*\d{1,2})?|curriculum vitae|cv|r[eé]sum[eé]|(?:daftar )?riwayat hidup)$/i;

// Nama dan kontak di bagian atas CV sudah jelas, jadi tidak ditampilkan sebagai teks yang tidak jelas
function readTop(section: Section, nameLine: CvLine) {
  const rows = joinWrapped(section);
  return rows.flatMap((row, index) => {
    if (row.text === nameLine.text || hasHome(row.text)) return [];
    const text = withoutContact(row.text.replace(/\S+\.\S+\/\S+/g, ""));
    const isBesideHome =
      isNearHome(rows, index) && !isWork(text) && !row.isLong;
    return !text || isBesideHome || isPlace(text) ? [] : text;
  });
}

export function readCv(lines: CvLine[], listedSkills: string[]): CvResult {
  const items: CvItem[] = [];
  const skills: string[] = [];
  const unclear: CvResult["unclear"] = [];
  const leave = (heading: string, texts: string[]) => {
    const left = texts
      .map(withoutContact)
      .filter((text) => /[\p{L}\d]/u.test(text));
    if (left.length > 0) unclear.push({ heading, lines: left });
  };

  const [nameLine] = lines.toSorted((a, b) => (b.size ?? 0) - (a.size ?? 0));

  for (const section of sectionsOf(lines, nameLine)) {
    const { heading } = section;
    if (section.lines.length === 0) {
      if (heading?.kinds.includes("custom")) {
        unclear.push({ heading: heading.name, lines: [] });
      }
      continue;
    }
    if (!heading) {
      leave("", readTop(section, nameLine));
      continue;
    }
    const { kinds, name } = heading;
    const has = (kind: (typeof kinds)[number]) => kinds.includes(kind);
    const rows = joinWrapped(section);
    const texts = rows.map(({ text }) => text);
    const isHome = (index: number) => isNearHome(rows, index);

    if (has("contact") && kinds.length === 1) {
      // Data pribadi bisa terselip di tengah pengalaman, dan lanjutannya tidak boleh hilang
      const next = rows.findIndex(({ text }) => periodIn(text));
      if (next >= 0) leave(name, texts.slice(next));
      continue;
    }
    if (has("language") || has("skill")) {
      const left: string[] = [];
      // Kontak di bawah daftar tidak selalu punya judul sendiri
      const firstHome = rows.findIndex(isHomeRow);
      for (const [index, { text }] of rows.entries()) {
        if (text === nameLine.text) continue;
        const isAfterHome =
          isHome(index) || (firstHome >= 0 && index > firstHome);
        const isLabelled =
          /(?:^|[\t|•·]\s*)(?:bahasa\s|(?:bahasa|languages?)\s*:)/i.test(
            text,
          ) ||
          (!isAfterHome && languagesIn(text));
        const found =
          has("language") || isLabelled ? readLanguages(text) : null;
        const last = items.at(-1);
        const { level, rest } = readLevel(text);
        if (found?.items.length) {
          items.push(...found.items);
          left.push(
            ...found.rest.filter(
              (piece) => readSkills(piece, listedSkills).length === 0,
            ),
          );
        } else if (has("skill")) {
          const read = readSkillList(
            text,
            listedSkills,
            isAfterHome ||
              (kinds.length > 1 && !has("language")) ||
              (readSkills(text, listedSkills).length === 0 &&
                text.split(/[,;•·|\t]/).some(isLikeHome)),
          );
          skills.push(...read.skills);
          items.push(...read.languages);
          left.push(...read.unclear);
        } else if (
          last?.kind === "language" &&
          !last.subtitle &&
          level &&
          rest.length === 0
        ) {
          last.subtitle = level;
        } else if (readSkills(text, listedSkills).length === 0) left.push(text);
      }
      leave(name, left);
    } else if (has("summary") && items.some(({ kind }) => kind === "summary")) {
      // Profil hanya punya satu ringkasan
      leave(name, texts);
    } else if (has("summary")) {
      const isLeft = ({ text, isLong }: Row, index: number) =>
        isHome(index) || (!isLong && !isSentence(text) && isLikeHome(text));
      const text = rows
        .filter((row, index) => !isLeft(row, index))
        .map(({ text }) => withoutContact(text))
        .filter(Boolean)
        .join("\n");
      if (text) items.push({ ...emptyCvItem, kind: "summary", title: text });
      leave(
        name,
        rows.filter(isLeft).map(({ text }) => text),
      );
    } else if (has("education") && !has("custom")) {
      const read = readEducation(rows);
      items.push(...read.map(({ item }) => item));
      if (read.length === 0) leave(name, texts);
      for (const { item, rest } of read) leave(`${name}, ${item.title}`, rest);
    } else if (has("other")) leave(name, texts);
    else {
      const isCustom = has("custom");
      const starts = startsOf(
        rows,
        ({ text }) => periodIn(text, isCustom) !== null,
      );
      leave(name, texts.slice(0, starts[0]));
      for (const group of groupsOf(rows, starts)) {
        const campus = has("education") ? readEducation(group) : [];
        if (campus.length > 0) {
          items.push(campus[0].item);
          leave(`${name}, ${campus[0].item.title}`, campus[0].rest);
          continue;
        }
        const written = group.map(({ text }) => text).join(" ");
        const kind = isCustom
          ? "custom"
          : has("organization") &&
              (!has("experience") || organizationWords.test(written))
            ? "organization"
            : has("project") && !(has("experience") && isWork(written))
              ? "project"
              : "experience";
        const { item, rest } = readEntry(group, kind);
        const isNamed =
          kind === "custom" || kind === "project"
            ? item.startMonth || item.writtenPeriod
            : isWork(item.title);
        const isAddress =
          !isNamed &&
          (isLikeAddress(item.title) || addressWords.test(item.title));
        if (!item.title || isAddress) {
          leave(
            name,
            group.map(({ text }) => text),
          );
          continue;
        }
        leave(`${name}, ${item.title}`, rest);
        items.push({ ...item, section: isCustom ? name.slice(0, 60) : "" });
      }
    }
  }

  // “P R O J E C T S” bukan TypeScript
  const everything = lines
    .filter(({ text }) => !headingOf(text) && !isPersonal(text))
    .map(({ text }) => text)
    .join("\n");
  return {
    skills: [
      ...new Map(
        [...skills, ...readSkills(everything, listedSkills)].map((skill) => [
          skill.toLowerCase(),
          skill,
        ]),
      ).values(),
    ],
    // Bahasa yang juga ditulis di bagian lain cukup muncul sekali, dengan kemampuannya
    items: items.filter(
      (item, index) =>
        item.kind !== "language" ||
        item.subtitle ||
        !items.some(
          ({ kind, title, subtitle }, order) =>
            kind === "language" &&
            title === item.title &&
            (subtitle || order < index),
        ),
    ),
    unclear,
  };
}
