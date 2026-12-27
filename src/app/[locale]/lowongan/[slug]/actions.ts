"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/db";
import { getPublishedJob } from "@/db/jobs";
import { reportReason, reports } from "@/db/schema";
import { MAX_NOTE_LENGTH, takeReportSlot } from "@/lib/report-limit";

const reportForm = z.object({
  slug: z.string(),
  reason: z.enum(reportReason.enumValues),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE_LENGTH)
    .transform((note) => note.replaceAll("\0", "") || null),
});

async function saveReport(form: FormData) {
  const report = reportForm.safeParse(Object.fromEntries(form));
  if (!report.success) return "invalid";

  try {
    const { slug, reason, note } = report.data;
    const job = await getPublishedJob(slug);
    if (!job) return "invalid";

    // Yang paling kanan ditulis oleh server kita, sisanya bisa dipalsukan pengirim
    const ip = (await headers()).get("x-forwarded-for")?.split(",").at(-1);
    if (!takeReportSlot(ip?.trim() ?? "")) return "limited";

    await db.insert(reports).values({ jobId: job.id, reason, note });
    return "sent";
  } catch (error) {
    console.error(error);
    return "failed";
  }
}

export async function sendReport(_previous: unknown, form: FormData) {
  return {
    status: await saveReport(form),
    reason: form.get("reason"),
    note: form.get("note"),
  };
}
