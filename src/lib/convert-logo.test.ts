import sharp from "sharp";
import { expect, test } from "vitest";
import { convertLogo } from "./convert-logo";

const svg = (color: string, size = 24) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><script>alert(1)</script><circle cx="${size / 2}" cy="${size / 2}" r="${size / 3}" fill="${color}"/></svg>`,
  );
const png = (size: number) =>
  sharp(svg("#0a5", size)).resize(size, size).png().toBuffer();

test("semua gambar menjadi WebP 256 px, termasuk SVG kecil", async () => {
  for (const image of [svg("#0a5"), await png(64), await png(900)]) {
    const logo = await convertLogo(image);
    expect(await sharp(logo ?? undefined).metadata()).toMatchObject({
      format: "webp",
      width: 256,
      height: 256,
    });
  }
});

test("yang terlalu kecil, tidak terlihat, atau bukan gambar ditolak", async () => {
  expect(await convertLogo(await png(48))).toBeNull();
  expect(await convertLogo(svg("#fff"))).toBeNull();
  expect(
    await convertLogo(Buffer.from("<html>bukan gambar</html>")),
  ).toBeNull();
});

test("ikon bawaan template tidak dipakai", async () => {
  const icon = Buffer.from(
    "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",
    "base64",
  );
  expect(await sharp(icon).metadata()).toMatchObject({ width: 180 });
  expect(await convertLogo(icon)).toBeNull();
});
