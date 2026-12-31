import { expect, test } from "vitest";
import { senderNetwork } from "./network";
import { isLimited, takeSlot } from "./request-limit";

const at = (time: string) => new Date(`2026-12-28T${time}+07:00`);
const take = (ip: string, now: Date) =>
  takeSlot(
    "report",
    senderNetwork(new Headers({ "x-forwarded-for": ip })),
    now,
  );
const send = (count: number, ip: string, now: Date) =>
  Array.from({ length: count }, () => take(ip, now));

test("laporan keenam dalam satu jam ditahan, lalu boleh lagi", () => {
  expect(send(6, "10.0.0.1", at("10:00"))).toEqual([
    ...Array(5).fill(true),
    false,
  ]);
  expect(take("10.0.0.2", at("10:00"))).toBe(true);
  expect(take("10.0.0.1", at("10:59"))).toBe(false);
  expect(isLimited("report", "10.0.0.1", at("10:59"))).toBe(true);
  expect(isLimited("alert", "10.0.0.1", at("10:59"))).toBe(false);
  expect(take("10.0.0.1", at("11:00"))).toBe(true);
});

test("alamat IPv6 di blok yang sama dihitung satu pengirim", () => {
  send(5, "2001:db8:1:2:aaaa::1", at("12:00"));
  expect(take("2001:db8:1:2:bbbb::9", at("12:00"))).toBe(false);
  expect(take("2001:db8:1:3::1", at("12:00"))).toBe(true);
  send(5, "::ffff:10.0.0.3", at("12:00"));
  expect(take("::ffff:10.0.0.4", at("12:00"))).toBe(true);
});
