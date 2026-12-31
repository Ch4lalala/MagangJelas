import { readCv } from "./read-cv.ts";
import { readPdfLines } from "./read-pdf.ts";

// Berjalan terpisah dari halamannya, supaya bacaan yang macet bisa dimatikan
addEventListener("message", async ({ data: { file, listedSkills } }) => {
  try {
    const lines = await readPdfLines(file);
    postMessage({ result: lines.length > 0 && readCv(lines, listedSkills) });
  } catch (error) {
    postMessage({ error: error instanceof Error ? error.name : "" });
  }
});
