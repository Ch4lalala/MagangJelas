"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { markApplied } from "@/db/applications";
import { getPublishedJob } from "@/db/jobs";
import { reportReason, reports } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { senderNetwork } from "@/lib/network";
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

export type ReportStatus = "sent" | "invalid" | "closed" | "limited" | "failed";

async function saveReport(form: FormData): Promise<ReportStatus> {
  const report = reportForm.safeParse(Object.fromEntries(form));
  if (!report.success) return "invalid";

  try {
    const { slug, reason, note } = report.data;
    const job = await getPublishedJob(slug);
    if (!job?.isOpen) return "closed";

    if (!takeReportSlot(senderNetwork(await headers()))) return "limited";

    await db.insert(reports).values({ jobId: job.id, reason, note });
    return "sent";
  } catch (error) {
    logError("Laporan gagal disimpan", error);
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

export async function apply(_previous: unknown, form: FormData) {
  const target = readLoginTarget({
    lamar: String(form.get("lamar")),
    kembali: String(form.get("kembali")),
  });
  if (!target.lamar) return "failed";

  let isLoggedIn: boolean;
  try {
    const login = await getSession();
    isLoggedIn = login !== null;
    if (login && !(await markApplied(login.user.id, target.lamar)))
      return "failed";
  } catch (error) {
    logError("Lamaran gagal ditandai", error);
    return "failed";
  }
  if (!isLoggedIn) redirect(`/masuk/perlu-masuk-lagi${loginQuery(target)}`);
  revalidatePath("/", "layout");
  return "done";
}
