import {
  claimAlert,
  countAlertEmailsToday,
  type DueAlert,
  listDueAlerts,
  releaseAlert,
} from "../db/alerts.ts";
import { listNewJobs } from "../db/jobs.ts";
import { sendEmail } from "../lib/email.ts";
import { parseJobQuery } from "../lib/job-query.ts";
import { logError } from "../lib/log-error.ts";
import { alertEmail } from "./alert-email.ts";

// Resend gratis hanya 100 email per hari, 20 sisanya untuk tautan masuk
const ALERT_DAILY_LIMIT = 80;
// Alert yang lama dimatikan tidak boleh mengirim lowongan berbulan-bulan sekaligus
const MAX_AGE_MS = 7 * 86_400_000;

async function sendAlert(alert: DueAlert) {
  const now = new Date();
  const since = new Date(
    Math.max(
      // Alert yang baru diganti dimulai lagi dari waktu penggantiannya
      alert.createdAt.getTime(),
      alert.lastSentAt?.getTime() ?? 0,
      now.getTime() - MAX_AGE_MS,
    ),
  );
  const query = parseJobQuery(alert.filters);
  const jobs = await listNewJobs(query, since);
  if (jobs.length === 0) return false;

  const logId = await claimAlert(alert, now);
  if (logId === null) return false;
  try {
    await sendEmail({ to: alert.email, ...alertEmail(alert, query, jobs) });
  } catch (error) {
    await releaseAlert(alert, logId);
    throw error;
  }
  return true;
}

export async function sendAlerts() {
  const sentBefore = await countAlertEmailsToday();
  let sent = 0;
  for (const alert of await listDueAlerts()) {
    if (sentBefore + sent >= ALERT_DAILY_LIMIT) {
      console.log(`Jatah ${ALERT_DAILY_LIMIT} alert habis, sisanya besok`);
      break;
    }
    try {
      if (await sendAlert(alert)) sent++;
    } catch (error) {
      logError("Alert gagal dikirim", error);
    }
  }
  console.log(`Alert terkirim: ${sent}`);
}
