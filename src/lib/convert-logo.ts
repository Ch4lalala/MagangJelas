import { createHash } from "node:crypto";
import sharp from "sharp";

const SIZE = 256;
const MIN_SIZE = 64;
const formats = ["png", "jpeg", "webp", "svg"];
// Ikon Bootstrap bawaan template BootstrapMade, yang sering lupa diganti pemilik situsnya
const templateIcons = [
  "66e7252ff9afd2c49ca8fd05f708bc330a42beaf1af7fc2ab6998cb3dc654bda",
  "b2156d87c51068306f9258d9501c6769148f070b5581113a8dff14cfffa2eeb4",
];

// SVG bisa memuat skrip, jadi semua gambar digambar ulang. null berarti tidak bisa dipakai
export async function convertLogo(content: Buffer) {
  const hash = createHash("sha256").update(content).digest("hex");
  if (templateIcons.includes(hash)) return null;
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
