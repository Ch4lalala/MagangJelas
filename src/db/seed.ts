import { sql } from "drizzle-orm";
import { assertLocalDatabase } from "./assert-local-database.ts";
import { db } from "./index.ts";
import { companies, exchangeRates, jobs } from "./schema.ts";
import { sampleCompanies, sampleJobs } from "./seed-data.ts";

assertLocalDatabase(process.env.DATABASE_URL);

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);
const dateInWib = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
});
const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

await db.transaction(async (tx) => {
  await tx.execute(
    sql`truncate ${companies}, ${jobs}, ${exchangeRates} restart identity cascade`,
  );

  const savedCompanies = await tx
    .insert(companies)
    .values(
      sampleCompanies.map((company) => ({
        ...company,
        careersUrl: `${company.websiteUrl}/karier`,
        status: "watched" as const,
      })),
    )
    .returning();
  const companyByName = new Map(
    savedCompanies.map((company) => [company.name, company]),
  );

  await tx.insert(jobs).values(
    sampleJobs.map(
      (
        {
          company: companyName,
          publishedDaysAgo,
          closesInDays,
          checkedDaysAgo = 0,
          jobBoard,
          sourceLanguage = "id",
          ...job
        },
        index,
      ) => {
        const company = companyByName.get(companyName);
        if (!company) throw new Error(`Perusahaan ${companyName} tidak ada`);

        const slug = slugify(`${job.title} ${companyName}`);
        const url = jobBoard
          ? `https://${jobBoard.toLowerCase()}.example/${slug}`
          : `${company.careersUrl}/${slug}`;

        return {
          ...job,
          slug,
          companyId: company.id,
          sourceLanguage,
          sourceName: jobBoard ?? companyName,
          sourceUrl: url,
          sourceJobId: `contoh-${index + 1}`,
          applyUrl: url,
          applyVia: jobBoard ? ("job_board" as const) : ("company" as const),
          publishedAt:
            job.status === "published" || job.status === "hidden"
              ? daysFromNow(-publishedDaysAgo)
              : null,
          closesAt:
            closesInDays === undefined
              ? null
              : dateInWib.format(daysFromNow(closesInDays)),
          lastCheckedAt: daysFromNow(-checkedDaysAgo),
        };
      },
    ),
  );

  await tx.insert(exchangeRates).values([
    { currency: "USD", rateToIdr: "16000" },
    { currency: "SGD", rateToIdr: "12500" },
  ]);
});

console.log(
  `Data contoh terisi: ${sampleCompanies.length} perusahaan, ${sampleJobs.length} lowongan`,
);
await db.$client.end();
