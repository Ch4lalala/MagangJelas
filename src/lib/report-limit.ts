import { createHmac, randomBytes } from "node:crypto";
import { dateInWib } from "./wib";

export const MAX_NOTE_LENGTH = 300;
const MAX_REPORTS = 5;
const WINDOW_MS = 60 * 60 * 1000;

let day = "";
let salt = randomBytes(32);
const sentTimes = new Map<string, number[]>();

// Alamat IP tidak boleh disimpan. Kunci hash-nya acak, hanya ada di memori,
// dan dibuang setiap ganti hari, jadi alamatnya tidak bisa dihitung balik.
export function takeReportSlot(network: string, now = new Date()) {
  const today = dateInWib(now);
  if (day !== today) {
    day = today;
    salt = randomBytes(32);
    sentTimes.clear();
  }

  const key = createHmac("sha256", salt).update(network).digest("base64");
  const recent = (sentTimes.get(key) ?? []).filter(
    (time) => time > now.getTime() - WINDOW_MS,
  );
  if (recent.length >= MAX_REPORTS) return false;

  sentTimes.set(key, [...recent, now.getTime()]);
  return true;
}
