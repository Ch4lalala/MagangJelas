export function assertLocalDatabase(url = "") {
  const isLocal =
    URL.canParse(url) &&
    ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

  if (!isLocal || process.env.NODE_ENV === "production") {
    throw new Error(
      "Data contoh hanya boleh diisi ke database lokal. Periksa DATABASE_URL di .env.",
    );
  }
}
