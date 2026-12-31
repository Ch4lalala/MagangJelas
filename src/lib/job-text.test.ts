import { expect, test } from "vitest";
import { agoText, getMarker, locationText, termsText } from "./job-text";

// 27 Desember pukul 00.30 WIB, padahal di UTC masih tanggal 26
const now = new Date("2026-12-26T17:30:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

test.each([
  ["2026-12-26", 0, { kind: "closesOn", date: new Date("2026-12-26") }],
  ["2026-12-27", 0, { kind: "closingSoon", days: 0 }],
  ["2027-01-03", 0, { kind: "closingSoon", days: 7 }],
  ["2027-01-04", 0, { kind: "new" }],
  ["2027-01-04", 48, { kind: "new" }],
  ["2027-01-04", 72, { kind: "closesOn", date: new Date("2027-01-04") }],
  [null, 0, { kind: "new" }],
  [null, 72, null],
])("penanda untuk tutup %s, tayang %i jam lalu", (closesAt, hours, marker) => {
  expect(getMarker({ closesAt, postedAt: hoursAgo(hours) }, now)).toEqual(
    marker,
  );
});

test.each([
  [0.2, "baru saja"],
  [1, "kemarin"],
  [48, "2 hari lalu"],
])("waktu tayang %d jam lalu", (hours, text) => {
  expect(agoText(hoursAgo(hours), now)).toBe(text);
});

test("waktu tayang di hari yang sama ditulis dalam jam", () => {
  const evening = new Date("2026-12-27T11:00:00Z");
  const posted = new Date("2026-12-27T07:00:00Z");
  expect(agoText(posted, evening)).toBe("4 jam lalu");
});

const terms = {
  durationMinMonths: 3,
  durationMaxMonths: 3,
  payMin: 2_500_000,
  payMax: 2_500_000,
  payCurrency: "IDR",
  payPeriod: "month",
} as const;
const noPay = { payMin: null, payMax: null, payPeriod: null } as const;
const noDuration = { durationMinMonths: null, durationMaxMonths: null };

test.each([
  [{}, "3 bulan, Rp2,5 juta/bulan"],
  [
    { durationMaxMonths: 6, payMin: 4_000_000, payMax: 6_000_000 },
    "3–6 bulan, Rp4–6 juta/bulan",
  ],
  [
    { ...noDuration, payMin: 750_000, payMax: 1_500_000 },
    "Rp750 ribu–1,5 juta/bulan",
  ],
  [{ payMax: null }, "3 bulan, mulai Rp2,5 juta/bulan"],
  [{ payMin: null }, "3 bulan, sampai Rp2,5 juta/bulan"],
  [
    { payMin: 800, payMax: 1200, payCurrency: "USD" },
    "3 bulan, USD 800–1.200/bulan",
  ],
  [
    { payMin: 25_000, payMax: 25_000, payPeriod: "hour" as const },
    "3 bulan, Rp25 ribu/jam",
  ],
  [noPay, "3 bulan (Dibayar)"],
  [{ ...noPay, ...noDuration }, "Dibayar"],
])("lama dan bayaran %j", (change, text) => {
  const job = { ...terms, ...change };
  expect(termsText(job)).toBe(text);
});

test("lokasi mengikuti PRD", () => {
  expect(locationText({ city: "Bandung", workMode: "wfh_id" })).toEqual({
    place: "Bandung",
    mode: "WFH Indonesia",
  });
  expect(locationText({ city: null, workMode: "wfh_id" }).place).toBe(
    "Dari rumah",
  );
});
