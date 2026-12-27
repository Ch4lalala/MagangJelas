import { createTranslator } from "next-intl";
import { expect, test } from "vitest";
import en from "../../messages/en.json";
import id from "../../messages/id.json";
import {
  getMarker,
  locationText,
  postedText,
  type Translate,
  termsText,
} from "./job-text";

const translator = (locale: string, messages: typeof id) =>
  createTranslator({ locale, messages, namespace: "JobCard" }) as Translate;
const tId = translator("id", id);
const tEn = translator("en", en);

// 27 Desember pukul 00.30 WIB, padahal di UTC masih tanggal 26
const now = new Date("2026-12-26T17:30:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

test.each([
  ["2026-12-27", 0, { kind: "closingSoon", days: 0 }],
  ["2027-01-03", 0, { kind: "closingSoon", days: 7 }],
  ["2027-01-04", 0, { kind: "new" }],
  ["2027-01-04", 48, { kind: "new" }],
  ["2027-01-04", 72, { kind: "closesOn", date: new Date("2027-01-04") }],
  [null, 0, { kind: "new" }],
  [null, 72, null],
])("penanda untuk tutup %s, tayang %i jam lalu", (closesAt, hours, marker) => {
  expect(getMarker({ closesAt, publishedAt: hoursAgo(hours) }, now)).toEqual(
    marker,
  );
});

test.each([
  [0.2, "Tayang baru saja"],
  [1, "Tayang kemarin"],
  [48, "Tayang 2 hari lalu"],
])("waktu tayang %d jam lalu", (hours, text) => {
  expect(postedText(hoursAgo(hours), now, tId)).toBe(text);
});

test("waktu tayang di hari yang sama ditulis dalam jam", () => {
  const evening = new Date("2026-12-27T11:00:00Z");
  const posted = new Date("2026-12-27T07:00:00Z");
  expect(postedText(posted, evening, tId)).toBe("Tayang 4 jam lalu");
  expect(postedText(posted, evening, tEn)).toBe("Posted 4 hours ago");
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
  [{}, "3 bulan, Rp2,5 juta/bulan", "3 months, Rp2.5M/month"],
  [
    { durationMaxMonths: 6, payMin: 4_000_000, payMax: 6_000_000 },
    "3–6 bulan, Rp4–6 juta/bulan",
    "3–6 months, Rp4–6M/month",
  ],
  [
    { ...noDuration, payMin: 750_000, payMax: 1_500_000 },
    "Rp750 ribu–1,5 juta/bulan",
    "Rp750K–1.5M/month",
  ],
  [{ payMax: null }, "3 bulan, mulai Rp2,5 juta/bulan", null],
  [{ payMin: null }, "3 bulan, sampai Rp2,5 juta/bulan", null],
  [
    { payMin: 800, payMax: 1200, payCurrency: "USD" },
    "3 bulan, USD 800–1.200/bulan",
    "3 months, USD 800–1,200/month",
  ],
  [
    { payMin: 25_000, payMax: 25_000, payPeriod: "hour" as const },
    "3 bulan, Rp25 ribu/jam",
    null,
  ],
  [noPay, "3 bulan (Paid)", "3 months (Paid)"],
  [{ ...noPay, ...noDuration }, "Paid", "Paid"],
])("lama dan bayaran %j", (change, idText, enText) => {
  const job = { ...terms, ...change };
  expect(termsText(job, tId, "id")).toBe(idText);
  if (enText) expect(termsText(job, tEn, "en")).toBe(enText);
});

test("lokasi mengikuti PRD", () => {
  expect(locationText({ city: "Bandung", workMode: "wfh_id" }, tId)).toEqual({
    place: "Bandung",
    mode: "WFH Indonesia",
  });
  expect(locationText({ city: null, workMode: "wfh_id" }, tId).place).toBe(
    "Dari rumah",
  );
});
