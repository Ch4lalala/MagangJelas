import type { DueAlert } from "../db/alerts.ts";
import type { ListedJob } from "../db/jobs.ts";
import { initials } from "../lib/initials.ts";
import { type JobQuery, jobListHref } from "../lib/job-query.ts";
import { dateText, locationText, termsText } from "../lib/job-text.ts";

// Gmail memotong email yang terlalu panjang, dan tautan berhentinya ikut hilang
const MAX_JOBS = 20;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);

const linkStyle = "color:#2e2822;font-weight:700;text-decoration:underline";

function describe(job: ListedJob) {
  const { place, mode } = locationText(job);
  return `${place} (${mode}), ${termsText(job)}.${job.closesAt ? ` Tutup ${dateText(job.closesAt)}.` : ""}`;
}

function logo({ companyName, companyLogoPath }: ListedJob) {
  const style =
    "width:54px;height:54px;border:1px solid #ebe3d5;border-radius:12px";
  return companyLogoPath
    ? `<img src="${process.env.APP_URL}${escapeHtml(companyLogoPath)}" alt="" width="54" height="54" style="${style};display:block;object-fit:contain">`
    : `<div style="${style};color:#776b5d;font-size:21px;font-weight:800;line-height:54px;text-align:center">${escapeHtml(initials(companyName))}</div>`;
}

const card = (
  job: ListedJob,
) => `<div style="margin-top:20px;padding:16px;background:#ffffff;border:1px solid #ebe3d5;border-radius:12px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:12px;vertical-align:top">${logo(job)}</td>
<td style="vertical-align:middle"><div style="font-weight:700">${escapeHtml(job.title)}</div><div style="color:#62574b;font-size:14px;line-height:20px">${escapeHtml(job.companyName)}</div></td>
</tr></table>
<p style="margin:12px 0">${escapeHtml(describe(job))}</p>
<a href="${process.env.APP_URL}/lowongan/${job.slug}" style="${linkStyle}">Lihat lowongan</a>
</div>`;

export function alertEmail(
  alert: Pick<DueAlert, "id" | "name" | "userName">,
  query: JobQuery,
  jobs: ListedJob[],
) {
  const firstName = alert.userName.split(" ")[0];
  const greeting = `Halo${firstName && ` ${firstName}`}, hari ini ada ${jobs.length} lowongan baru yang sesuai alertmu.`;
  const reason = `Kamu menerima email ini karena memasang alert “${alert.name}”.`;
  const stopUrl = `${process.env.APP_URL}/matikan-alert/${alert.id}`;
  const listUrl = `${process.env.APP_URL}${jobListHref({ ...query, urut: "terbaru" })}`;
  const shown = jobs.slice(0, MAX_JOBS);
  const hidden = jobs.length - shown.length;

  return {
    subject: `${jobs.length} magang baru: ${alert.name}`,
    text: [
      greeting,
      ...shown.map(
        (job) =>
          `${job.title}, ${job.companyName}\n${describe(job)}\n${process.env.APP_URL}/lowongan/${job.slug}`,
      ),
      ...(hidden > 0 ? [`${hidden} lowongan lainnya: ${listUrl}`] : []),
      `${reason}\nMatikan alert ini: ${stopUrl}`,
    ].join("\n\n"),
    html: `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f3eeea">
<div style="max-width:560px;margin:0 auto;padding:24px 20px;color:#2e2822;font:16px/24px 'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;overflow-wrap:anywhere">
<p style="margin:0">${escapeHtml(greeting)}</p>
${shown.map(card).join("\n")}
${hidden > 0 ? `<p style="margin:20px 0 0"><a href="${escapeHtml(listUrl)}" style="${linkStyle}">Lihat ${hidden} lowongan lainnya</a></p>` : ""}
<p style="margin:20px 0 0;color:#62574b;font-size:14px;line-height:20px">${escapeHtml(reason)}<br><a href="${stopUrl}" style="${linkStyle}">Matikan alert ini</a></p>
</div>
</body></html>`,
  };
}
