import { addDays, daysBetween } from "./wib.ts";

// Hari Senin di baris pertama
export const rowOf = (date: string) => (new Date(date).getUTCDay() + 6) % 7;

export const yearsWith = (dates: string[], today: string) =>
  [...new Set([today, ...dates].map((date) => date.slice(0, 4)))]
    .toSorted()
    .toReversed();

export function weeksOf(year: string) {
  const [first, last] = [`${year}-01-01`, `${year}-12-31`];
  const monday = addDays(first, -rowOf(first));
  return Array.from(
    { length: Math.ceil((daysBetween(monday, last) + 1) / 7) },
    (_, week) =>
      Array.from({ length: 7 }, (_, day) =>
        addDays(monday, week * 7 + day),
      ).filter((date) => date >= first && date <= last),
  );
}
