import { cleanLine } from "./job-input.ts";
import type { CvLine } from "./read-cv.ts";

const MAX_PAGES = 10;

export async function readPdfLines(file: File): Promise<CvLine[]> {
  // Dipakai pdf.js, tetapi belum ada di Safari sebelum 18.4 dan Chrome sebelum 122
  globalThis.Iterator ??= {
    prototype: Object.getPrototypeOf(
      Object.getPrototypeOf([][Symbol.iterator]()),
    ),
  } as typeof Iterator;
  const { extractTextItems, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(file, {
    verbosity: 0,
  });
  try {
    const { items } = await extractTextItems(pdf, {
      pages: Array.from({ length: MAX_PAGES }, (_, index) => index + 1),
    });
    const lines: CvLine[] = [];
    for (const page of items) {
      let y = Number.NaN;
      let endX = 0;
      for (const item of page) {
        if (!item.str.trim()) continue;
        const gap = item.x - endX;
        const isSameLine =
          Math.abs(item.y - y) < item.fontSize / 2 && gap > -item.fontSize;
        const last = lines[lines.length - 1];
        if (isSameLine) {
          last.text +=
            (gap > item.fontSize * 1.5
              ? "\t"
              : gap > item.fontSize * 0.15
                ? " "
                : "") + item.str;
        } else {
          lines.push({ text: item.str, x: item.x });
        }
        y = item.y;
        endX = item.x + item.width;
      }
    }
    return lines.map(({ text, x }) => ({
      text: text.split("\t").map(cleanLine).filter(Boolean).join("\t"),
      x,
    }));
  } finally {
    await pdf.loadingTask.destroy();
  }
}
