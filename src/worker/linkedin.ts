import { z } from "zod";
import { cleanLine } from "../lib/job-input.ts";

const MAX_ITEMS = 100;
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
export async function fetchLinkedIn(day: number) {
  const response = await fetch(
    `https://api.apify.com/v2/actors/valig~linkedin-jobs-scraper/run-sync-get-dataset-items?fields=${fields}&maxItems=${MAX_ITEMS}`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.APIFY_TOKEN}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        keywords: keywords[day % keywords.length],
        location: "Indonesia",
        datePosted: "r604800",
        limit: MAX_ITEMS,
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
