export function senderNetwork(headers: Headers) {
  // Yang paling kanan ditulis oleh server kita, sisanya bisa dipalsukan pengirim
  const ip = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  // Satu pelanggan IPv6 biasanya memegang seluruh blok /64
  return ip.includes(".")
    ? ip
    : ip.split("::")[0].split(":").slice(0, 4).join(":");
}
