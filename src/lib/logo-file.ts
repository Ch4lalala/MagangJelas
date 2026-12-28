export const MAX_LOGO_BYTES = 500_000;

// SVG tidak diterima karena bisa memuat skrip
export const logoTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

// Dibaca dari isinya, karena nama dan jenis file dari browser bisa dipalsukan
export function logoExtension(content: Buffer) {
  const starts = content.toString("latin1", 0, 12);
  if (starts.startsWith("\x89PNG\r\n\x1a\n")) return "png";
  if (starts.startsWith("\xff\xd8\xff")) return "jpg";
  if (starts.startsWith("RIFF") && starts.endsWith("WEBP")) return "webp";
  return null;
}
