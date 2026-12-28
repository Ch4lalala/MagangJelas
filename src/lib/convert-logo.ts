import sharp from "sharp";

const SIZE = 256;
const MIN_SIZE = 64;
const formats = ["png", "jpeg", "webp", "svg"];

// SVG bisa memuat skrip, jadi semua gambar digambar ulang. null berarti tidak bisa dipakai
export async function convertLogo(content: Buffer) {
  try {
    const image = sharp(content, { limitInputPixels: 25_000_000 });
    const { format, width, height } = await image.metadata();
    const isTooSmall =
      format !== "svg" && Math.max(width ?? 0, height ?? 0) < MIN_SIZE;
    if (!formats.includes(format ?? "") || isTooSmall) return null;

    const logo = await image
      .rotate()
      .resize(SIZE, SIZE, { fit: "contain", background: "#0000" })
      .webp()
      .toBuffer();
    // Logo putih untuk latar gelap tidak akan terlihat di kotak kita yang putih
    const { channels } = await sharp(
      await sharp(logo).flatten({ background: "#fff" }).toBuffer(),
    ).stats();
    return channels.every(({ stdev }) => stdev < 3) ? null : logo;
  } catch {
    return null;
  }
}
