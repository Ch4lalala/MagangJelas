import { expect, test } from "vitest";
import { takeReportSlot } from "./report-limit";

const at = (time: string) => new Date(`2026-12-28T${time}+07:00`);
const send = (count: number, ip: string, now: Date) =>
  Array.from({ length: count }, () => takeReportSlot(ip, now));

test("laporan keenam dalam satu jam ditahan, lalu boleh lagi", () => {
  expect(send(6, "10.0.0.1", at("10:00"))).toEqual([
    ...Array(5).fill(true),
    false,
  ]);
  expect(takeReportSlot("10.0.0.2", at("10:00"))).toBe(true);
  expect(takeReportSlot("10.0.0.1", at("10:59"))).toBe(false);
  expect(takeReportSlot("10.0.0.1", at("11:00"))).toBe(true);
});

test("alamat IPv6 di blok yang sama dihitung satu pengirim", () => {
  send(5, "2001:db8:1:2:aaaa::1", at("12:00"));
  expect(takeReportSlot("2001:db8:1:2:bbbb::9", at("12:00"))).toBe(false);
  expect(takeReportSlot("2001:db8:1:3::1", at("12:00"))).toBe(true);
  send(5, "::ffff:10.0.0.3", at("12:00"));
  expect(takeReportSlot("::ffff:10.0.0.4", at("12:00"))).toBe(true);
});
