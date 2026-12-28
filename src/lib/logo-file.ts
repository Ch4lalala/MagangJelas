export const MAX_LOGO_BYTES = 500_000;

// PNG dan JPG hanya ada di logo yang diunggah sebelum semuanya diubah ke WebP
export const logoTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};
