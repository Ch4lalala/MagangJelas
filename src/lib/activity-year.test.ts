import { expect, test } from "vitest";
import { weeksOf, yearsWith } from "./activity-year.ts";
import { dateInWib } from "./wib.ts";

test("tahun berganti pukul 00.00 WIB, dan tahun lama tetap bisa dipilih", () => {
  const [before, after] = ["23:59", "24:00"].map((time) =>
    dateInWib(new Date(`2026-12-31T${time}:00+07:00`)),
  );
  expect(yearsWith([before], before)).toEqual(["2026"]);
  expect(yearsWith([before], after)).toEqual(["2027", "2026"]);
  expect(yearsWith([before, after], after)).toEqual(["2027", "2026"]);

  const [days2026, days2027] = ["2026", "2027"].map((year) =>
    weeksOf(year).flat(),
  );
  expect(days2026).toContain(before);
  expect(days2026).not.toContain(after);
  expect(days2027).toHaveLength(365);
  expect([days2027[0], days2027.at(-1)]).toEqual([after, "2027-12-31"]);
  // Tahun kabisat yang mulai hari Minggu punya minggu terbanyak
  expect(weeksOf("2040").map((week) => week.length)).toEqual([
    1,
    ...Array(52).fill(7),
    1,
  ]);
});
