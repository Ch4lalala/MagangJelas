import { z } from "zod";
import { takeFromDailyLimit } from "../db/intake.ts";
import { jobBoards } from "../lib/job-input.ts";

const SEARCHES_PER_DAY = 30;
const roles = [
  "backend developer",
  "frontend developer",
  "data analyst",
  "UI/UX designer",
  "mobile developer",
  "IT support",
  "machine learning",
  "QA engineer",
  "devops",
  "cyber security",
  "game developer",
  "product manager",
];
const cities = [
  "Jakarta",
  "Bandung",
  "Yogyakarta",
  "Surabaya",
  "Tangerang",
  "Malang",
  "Semarang",
  "Denpasar",
  "Bekasi",
  "Batam",
  "Depok",
];

const answer = z.object({
  web: z.object({ results: z.array(z.object({ url: z.url() })) }).optional(),
});

// null berarti jatah hari ini sudah habis
export async function searchWeb(wordsFor: (turn: number) => string) {
  const turn = await takeFromDailyLimit("web_search", SEARCHES_PER_DAY);
  if (turn === null) return null;
  const query = new URLSearchParams({
    q: wordsFor(turn),
    country: "ID",
    count: "20",
  });
  const response = await fetch(
    `https://api.search.brave.com/res/v1/web/search?${query}`,
    {
      headers: {
        accept: "application/json",
        "x-subscription-token": process.env.BRAVE_SEARCH_API_KEY ?? "",
      },
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!response.ok)
    throw Object.assign(new Error("Brave menolak"), { code: response.status });
  const { web } = answer.parse(await response.json());
  return web?.results.map(({ url }) => url) ?? [];
}

const withoutBoards = Object.keys(jobBoards)
  .slice(0, 8)
  .map((board) => `-site:${board}`)
  .join(" ");

// Bergantian menurut posisi dan kota, dan besoknya dilanjutkan dari urutan terakhir
export function searchWords(day: number, turn: number) {
  const index =
    (day * SEARCHES_PER_DAY + turn) % (roles.length * cities.length);
  const role = roles[index % roles.length];
  const city = cities[index % cities.length];
  return `magang ${role} ${city} ${withoutBoards}`;
}
