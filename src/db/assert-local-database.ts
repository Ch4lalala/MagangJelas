import pg from "pg";

export function assertLocalDatabase(url = "") {
  const isLocal =
    URL.canParse(url) &&
    // Host yang benar-benar dipakai pg, karena ?host= di alamatnya bisa menggantinya
    ["localhost", "127.0.0.1"].includes(new pg.Client(url).host);

  if (!isLocal || process.env.NODE_ENV === "production") {
    throw new Error(
      "Data contoh hanya boleh diisi ke database lokal. Periksa DATABASE_URL di .env.",
    );
  }
}
