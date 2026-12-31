import { createHmac, randomBytes } from "node:crypto";
import { dateInWib } from "./wib";

export const MAX_NOTE_LENGTH = 300;
// Satu kampus bisa memakai satu alamat, jadi yang butuh akun dilonggarkan
const maxPerHour = { report: 5, alert: 20, cv: 20 };
const WINDOW_MS = 60 * 60 * 1000;

export type Limited = keyof typeof maxPerHour;

// Di globalThis, karena proxy.ts dan halamannya memuat file ini sendiri-sendiri
const memory = globalThis as typeof globalThis & {
  requestLimit?: { day: string; salt: Buffer; times: Map<string, number[]> };
};

// Alamat IP tidak boleh disimpan. Kunci hash-nya acak, hanya ada di memori,
// dan dibuang setiap ganti hari, jadi alamatnya tidak bisa dihitung balik.
function recentOf(kind: Limited, network: string, now: Date) {
  const day = dateInWib(now);
  if (memory.requestLimit?.day !== day) {
    memory.requestLimit = { day, salt: randomBytes(32), times: new Map() };
  }
  const { salt, times } = memory.requestLimit;
  const key = createHmac("sha256", salt)
    .update(`${kind} ${network}`)
    .digest("base64");
  const recent = (times.get(key) ?? []).filter(
    (time) => time > now.getTime() - WINDOW_MS,
  );
  return { times, key, recent };
}

export const isLimited = (kind: Limited, network: string, now = new Date()) =>
  recentOf(kind, network, now).recent.length >= maxPerHour[kind];

export function takeSlot(kind: Limited, network: string, now = new Date()) {
  if (isLimited(kind, network, now)) return false;
  const { times, key, recent } = recentOf(kind, network, now);
  times.set(key, [...recent, now.getTime()]);
  return true;
}
