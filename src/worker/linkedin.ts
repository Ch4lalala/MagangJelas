import { z } from "zod";
import { cleanLine } from "../lib/job-input.ts";
import { logError } from "../lib/log-error.ts";

const LAST_WEEK = "r604800";
const LAST_MONTH = "r2592000";
// Bergantian setiap hari, supaya sehari cukup satu panggilan
const keywords = [
  "software engineer intern",
  "data intern",
  "web developer intern",
  "ui ux intern",
  "it support intern",
  "mobile developer intern",
  "machine learning intern",
  "cyber security intern",
  "devops intern",
  "quality assurance intern",
  "game developer intern",
  "product manager intern",
];

const text = z
  .string()
  .nullish()
  .transform((value) => cleanLine(value ?? ""));

const posting = z.object({
  id: z
    .union([z.string(), z.number()])
    .transform(String)
    .pipe(z.string().regex(/^\d+$/)),
  title: text.pipe(z.string().min(1).max(200)),
  companyName: text.pipe(z.string().min(1).max(100)),
  postedDate: text.transform(
    (value) => /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0] ?? null,
  ),
  location: text,
  applyType: text,
  applyUrl: text,
  description: z
    .string()
    .nullish()
    .transform((value) => value ?? ""),
});

export type LinkedInPosting = z.infer<typeof posting>;

const fields =
  "id,title,companyName,url,postedDate,location,workType,contractType,salary,applyType,applyUrl,description";

// Isi lowongannya hanya boleh ada di memori, jadi tidak pernah ditulis ke log atau database
async function fetchLinkedIn(
  words: string,
  datePosted: string,
  maxItems: number,
) {
  const response = await fetch(
    `https://api.apify.com/v2/actors/valig~linkedin-jobs-scraper/run-sync-get-dataset-items?fields=${fields}&maxItems=${maxItems}`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.APIFY_TOKEN}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        keywords: words,
        location: "Indonesia",
        datePosted,
        limit: maxItems,
        titleInclude: ["intern", "internship", "magang"],
        titleExclude: ["internal", "international", "unpaid"],
      }),
      signal: AbortSignal.timeout(310_000),
    },
  );
  if (!response.ok)
    throw Object.assign(new Error("Apify menolak"), { code: response.status });
  const items = z.array(z.unknown()).parse(await response.json());
  return items.flatMap((item) => posting.safeParse(item).data ?? []);
}

export const fetchDailyLinkedIn = (day: number) =>
  fetchLinkedIn(keywords[day % keywords.length], LAST_WEEK, 100);

// Jatah yang tidak terpakai diteruskan ke kata kunci berikutnya
export async function* fetchInitialLinkedIn(maxItems: number) {
  let left = maxItems;
  for (const [index, words] of keywords.entries()) {
    if (left === 0) return;
    const share = Math.ceil(left / (keywords.length - index));
    try {
      const items = await fetchLinkedIn(words, LAST_MONTH, share);
      left -= items.length;
      yield* items;
    } catch (error) {
      logError(`LinkedIn, ${words}: gagal diambil`, error);
    }
  }
}
