import { headingOf } from "./cv-headings.ts";
import { cleanLine } from "./job-input.ts";
import { bullet, type CvLine } from "./read-cv.ts";

const MAX_PAGES = 10;
const MAX_MS = 20_000;

type Piece = {
  text: string;
  x: number;
  endX: number;
  y: number;
  size: number;
  font: string;
};

// Urutan teks di dalam PDF bisa berbeda dari yang terlihat, jadi barisnya disusun dari letaknya
function rowsOf(pieces: Piece[], maxGap = 1.5) {
  const rows: Piece[][] = [];
  for (const piece of pieces.toSorted((one, other) => other.y - one.y)) {
    const row = rows.at(-1);
    if (row && row[0].y - piece.y < Math.max(row[0].size, piece.size) * 0.45) {
      row.push(piece);
    } else rows.push([piece]);
  }
  return rows.map((row) => {
    const parts: Piece[] = [];
    for (const piece of row.toSorted((one, other) => one.x - other.x)) {
      const last = parts.at(-1);
      const gap = last ? piece.x - last.endX : 0;
      // Huruf tebal tiruan ditulis dua kali di tempat yang hampir sama
      if (last?.text.endsWith(piece.text) && gap < -piece.size / 2) {
        continue;
      }
      if (last && (gap < piece.size * maxGap || isBulletOnly(last.text))) {
        const hasBullet = isBulletOnly(last.text);
        last.text +=
          (hasBullet || gap > piece.size * 0.15 ? " " : "") + piece.text;
        last.endX = Math.max(last.endX, piece.endX);
        last.size = hasBullet ? piece.size : Math.max(last.size, piece.size);
        if (hasBullet) last.font = piece.font;
      } else parts.push({ ...piece });
    }
    return parts;
  });
}

const isBulletOnly = (text: string) =>
  bullet.test(`${text.trim()} `) && text.trim().length === 1;

// Dua kolom hanya kalau ada judul bagian di kolom kanan, supaya tanggal yang rata kanan tidak dianggap kolom
function gutterOf(rows: Piece[][], previous?: number) {
  const parts = rows.flat();
  const headings = parts.filter(({ text }) => headingOf(cleanLine(text)));
  const left = Math.min(...parts.map(({ x }) => x));
  const starts = [...new Set(headings.map(({ x }) => Math.round(x)))].toSorted(
    (one, other) => one - other,
  );
  const candidates = starts.filter(
    (x, index) => x - (index > 0 ? starts[index - 1] : left) > 80,
  );
  for (const x of candidates) {
    const top = Math.max(
      ...headings.filter((heading) => heading.x >= x - 1).map(({ y }) => y),
    );
    const beside = parts.filter(
      (part) => part.x < x - 40 && part.y <= top + part.size,
    );
    const crossing = beside.filter(({ endX }) => endX > x + 5);
    const inside = beside.filter(({ endX }) => endX <= x + 5);
    if (inside.length < 3 || crossing.length > inside.length / 10) continue;
    return (Math.max(...inside.map(({ endX }) => endX)) + x) / 2;
  }
  const isCrossed = (gutter: number) =>
    parts.some(({ x, endX }) => x < gutter - 20 && endX > gutter + 20);
  return previous && !isCrossed(previous) ? previous : undefined;
}

function linesOf(rows: Piece[][]): CvLine[] {
  return rows.flatMap((row) => {
    // Ada template yang menaruh judul bagian di kiri dan isinya di kanan
    const isLabel = row.length > 1 && headingOf(cleanLine(row[0].text));
    const groups = isLabel ? [row.slice(0, 1), row.slice(1)] : [row];
    return groups.map((parts) => ({
      text: parts
        .map(({ text }) => cleanLine(text))
        .filter(Boolean)
        .join("\t"),
      x: parts[0].x,
      endX: Math.max(...parts.map(({ endX }) => endX)),
      size: parts[0].size,
      style: `${parts[0].font} ${Math.round(parts[0].size * 2)}`,
    }));
  });
}

function arrange(pages: Piece[][]) {
  const lines: CvLine[] = [];
  let left: CvLine[] = [];
  let right: CvLine[] = [];
  let gutter: number | undefined;
  const closeColumns = () => {
    const [first, ...others] = right;
    lines.push(...left);
    if (first) lines.push({ ...first, isNewColumn: true }, ...others);
    left = [];
    right = [];
  };
  for (const page of pages) {
    if (page.length === 0) continue;
    // Jarak antarkolom bisa sesempit jarak antara judul dan tanggalnya
    const rows = rowsOf(page, 0.7);
    gutter = gutterOf(rows, gutter);
    if (gutter === undefined) {
      closeColumns();
      lines.push(...linesOf(rowsOf(page)));
      continue;
    }
    const middle = gutter;
    const isWide = ({ x, endX }: Piece) => x < middle && endX > middle + 5;
    const lastWide = rows.findLastIndex((row) => row.some(isWide));
    const isAbove = (index: number) =>
      index <= lastWide &&
      !rows
        .slice(0, index)
        .flat()
        .some(({ text }) => headingOf(cleanLine(text)));
    const above = rows.filter((_, index) => isAbove(index));
    const bottom = Math.min(...above.flat().map(({ y }) => y));
    const beside = page.filter(({ y }) => y < bottom);
    if (left.length + right.length === 0) lines.push(...linesOf(above));
    else left.push(...linesOf(above));
    left.push(...linesOf(rowsOf(beside.filter(({ x }) => x < middle))));
    right.push(...linesOf(rowsOf(beside.filter(({ x }) => x >= middle))));
  }
  closeColumns();
  return lines;
}

export async function readPdfLines(file: File): Promise<CvLine[]> {
  // Dipakai pdf.js, tetapi belum ada di Safari sebelum 18.4 dan Chrome sebelum 122
  globalThis.Iterator ??= {
    prototype: Object.getPrototypeOf(
      Object.getPrototypeOf([][Symbol.iterator]()),
    ),
  } as typeof Iterator;
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(file, { verbosity: 0 });
  // Pekerjaan yang belum selesai ikut dibatalkan oleh destroy
  const timer = setTimeout(() => pdf.loadingTask.destroy(), MAX_MS);
  try {
    if (pdf.numPages > MAX_PAGES) {
      throw new DOMException("Halamannya terlalu banyak", "QuotaExceededError");
    }
    const pages: Piece[][] = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const { items } = await (await pdf.getPage(page)).getTextContent();
      pages.push(
        items.flatMap((item) => {
          if (!("str" in item) || !item.str.trim()) return [];
          const [, , c, d, x, y] = item.transform;
          return {
            text: item.str,
            x,
            endX: x + item.width,
            y,
            size: Math.hypot(c, d),
            font: item.fontName,
          };
        }),
      );
    }
    return arrange(pages);
  } finally {
    clearTimeout(timer);
    await pdf.loadingTask.destroy();
  }
}
