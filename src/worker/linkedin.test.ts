import { expect, test } from "vitest";
import { posting, readLinkedInPay } from "./linkedin.ts";

const monthly = { payCurrency: "IDR", payPeriod: "month" };

test.each([
  [
    "IDR 2,000,000.00/mo - IDR 4,000,000.00/mo",
    { payMin: 2_000_000, payMax: 4_000_000, ...monthly },
    "IDR 2,000,000 - IDR 4,000,000/mo",
  ],
  [
    "2M-4M IDR/month",
    { payMin: 2_000_000, payMax: 4_000_000, ...monthly },
    "IDR 2 juta-4 juta/month",
  ],
  [
    "2.5M IDR/month",
    { payMin: 2_500_000, payMax: 2_500_000, ...monthly },
    "IDR 2.5 juta/month",
  ],
  [
    "$5.00/hr - $8.00/hr",
    { payMin: 5, payMax: 8, payCurrency: "USD", payPeriod: "hour" },
    "$5 - $8/hr",
  ],
  ["IDR 24,000,000.00/yr", {}, "IDR 24,000,000/year"],
  ["", {}, undefined],
  ["Kompetitif", {}, undefined],
])("kolom salary “%s” terbaca", (salary, facts, pay) => {
  expect(readLinkedInPay(salary)).toEqual({
    facts,
    evidence: pay ? { pay } : {},
  });
});

test.each([
  ["Dealls – Jobs, CV & Mentoring", "Dealls"],
  ["PT Contoh | Karier", "PT Contoh"],
  ["Visible One - MM", "Visible One - MM"],
])("nama perusahaan “%s” dibaca tanpa slogan", (companyName, name) => {
  const item = { id: 1, title: "Data Intern", companyName };
  expect(posting.parse(item).companyName).toBe(name);
});
