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
