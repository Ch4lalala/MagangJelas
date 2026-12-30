import type { jobs } from "@/db/schema";

export const cleanLine = (text: string) =>
  text.replaceAll("\0", "").replace(/\s+/g, " ").trim();

export function parseWebAddress(text: string) {
  const address = cleanLine(text);
  const url = URL.parse(
    /^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `https://${address}`,
  );
  const isWeb =
    url &&
    ["http:", "https:"].includes(url.protocol) &&
    /\.[a-z][a-z0-9-]+$/i.test(url.hostname) &&
    !url.username &&
    !url.password;
  return isWeb ? url.href : null;
}

// Satu daftar aplikasi loker dan media sosial yang tidak pernah dibuka worker
export const jobBoards: Record<string, string> = {
  "linkedin.com": "LinkedIn",
  "lnkd.in": "LinkedIn",
  "glints.com": "Glints",
  "jobstreet.com": "JobStreet",
  "jobstreet.co.id": "JobStreet",
  "indeed.com": "Indeed",
  "kalibrr.com": "Kalibrr",
  "kalibrr.id": "Kalibrr",
  "karir.com": "Karir.com",
  "dealls.com": "Dealls",
  "loker.id": "Loker.id",
  "lokerid.com": "LokerID",
  "topkarir.com": "TopKarir",
  "kitalulus.com": "KitaLulus",
  "pintarnya.com": "Pintarnya",
  "cake.me": "Cake",
  "prosple.com": "Prosple",
  "maganghub.kemnaker.go.id": "MagangHub",
  "karirhub.kemnaker.go.id": "Karirhub",
  "glassdoor.com": "Glassdoor",
  "glassdoor.co.id": "Glassdoor",
  "jooble.org": "Jooble",
  "jora.com": "Jora",
  "talent.com": "Talent.com",
  "careerjet.co.id": "Careerjet",
  "internshala.com": "Internshala",
  "bebee.com": "beBee",
  "glassdoor.sg": "Glassdoor",
  "glassdoor.co.in": "Glassdoor",
  "adakarir.com": "Adakarir",
  "alokerja.com": "Alokerja",
  "arest.web.id": "Arest",
  "bersamabumn.com": "Bersama BUMN",
  "bosshire.co.id": "Bosshire",
  "builtin.com": "Built In",
  "cakapinterview.com": "Cakap Interview",
  "jobs.dicoding.com": "Dicoding Jobs",
  "disnakerja.com": "Disnakerja",
  "disnakerja.id": "Disnakerja",
  "foundit.id": "Foundit",
  "foundit.sg": "Foundit",
  "freehire.me": "FreeHire",
  "gamesjobsdirect.com": "Games Jobs Direct",
  "career.igdx.id": "IGDX Career",
  "getredy.id": "Getredy",
  "goletskerja.com": "Goletskerja",
  "halodesigners.com": "Halo Designers",
  "hiredchina.com": "HiredChina",
  "infokerjabumn.com": "Info Kerja BUMN",
  "interndock.com": "InternDock",
  "internsg.com": "InternSG",
  "internships.com": "Internships.com",
  "jobleads.com": "JobLeads",
  "jobnas.com": "Jobnas",
  "karirlab.co": "KarirLab",
  "larajobs.com": "LaraJobs",
  "lokerbumn.com": "Loker BUMN",
  "lokerind.com": "Lokerind",
  "lokerjogja.id": "Loker Jogja",
  "lokersemar.id": "Loker Semar",
  "magang.id": "Magang.id",
  "naukri.com": "Naukri",
  "newgrad.ai": "NewGrad",
  "parttimesabtuminggu.com": "Part Time Sabtu Minggu",
  "qatestingjobs.com": "QA Testing Jobs",
  "radarbumn.id": "Radar BUMN",
  "rekrutmenpertamina.com": "Rekrutmen Pertamina",
  "specialskill.id": "Special Skill",
  "trabajo.org": "Trabajo",
  "wantedly.com": "Wantedly",
  "weekday.works": "Weekday",
  "workopia.io": "Workopia",
  "ziprecruiter.com": "ZipRecruiter",
  "licdn.com": "LinkedIn",
  "instagram.com": "Instagram",
  "facebook.com": "Facebook",
  "threads.net": "Threads",
  "threads.com": "Threads",
  "tiktok.com": "TikTok",
  "twitter.com": "X",
  "x.com": "X",
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "t.me": "Telegram",
  "whatsapp.com": "WhatsApp",
  "wa.me": "WhatsApp",
  "reddit.com": "Reddit",
  "quora.com": "Quora",
  "pinterest.com": "Pinterest",
  "scribd.com": "Scribd",
  "medium.com": "Medium",
  "docs.google.com": "Google Forms",
  "forms.gle": "Google Forms",
  "forms.office.com": "Microsoft Forms",
  "forms.cloud.microsoft": "Microsoft Forms",
  "jotform.com": "Jotform",
  "sites.google.com": "Google Sites",
};

// Dealls juga merekrut untuk dirinya sendiri di situsnya. Yang dilewati hanya lowongan perusahaan lain
const isDeallsItself = ({ hostname, pathname }: URL) =>
  /(^|\.)dealls\.com$/.test(hostname) &&
  (!/(loker|karir)(\/|$)/.test(pathname) ||
    /[/~]dealls-yc-w22\/?$/.test(pathname));

export function jobBoardOf(url: string) {
  const address = new URL(url);
  if (isDeallsItself(address)) return null;
  const { hostname } = address;
  const domain = Object.keys(jobBoards).find(
    (board) => hostname === board || hostname.endsWith(`.${board}`),
  );
  return domain ? jobBoards[domain] : null;
}

export const isOnLinkedIn = (url: string) => jobBoardOf(url) === "LinkedIn";

type ApplyVia = (typeof jobs.$inferSelect)["applyVia"];

// Lamaran lewat email bisa berasal dari situs perusahaan atau aplikasi loker
export const isOnCompanySite = (job: {
  applyVia: ApplyVia;
  sourceUrl: string;
}) => job.applyVia !== "job_board" && !jobBoardOf(job.sourceUrl);

export function sourceNameOf(
  url: string,
  applyVia: ApplyVia,
  companyName: string,
) {
  if (isOnCompanySite({ applyVia, sourceUrl: url })) return companyName;
  return jobBoardOf(url) ?? new URL(url).hostname.replace(/^www\./, "");
}

const MAX_AMOUNT = 2_000_000_000;

// undefined berarti tulisannya tidak terbaca, null berarti memang kosong
export function parseAmount(text: string) {
  const amount = text.trim();
  if (!amount) return null;
  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(amount)) return undefined;
  const value = Number(amount.replace(/[.,]/g, ""));
  return value > 0 && value <= MAX_AMOUNT ? value : undefined;
}

export function parseDuration(text: string) {
  if (!text.trim()) return { durationMinMonths: null, durationMaxMonths: null };
  const [, first, last = first] =
    text
      .trim()
      .match(/^(\d{1,2})(?:\s*(?:-|–|sampai)\s*(\d{1,2}))?(?:\s*bulan)?$/i) ??
    [];
  const [durationMinMonths, durationMaxMonths] = [Number(first), Number(last)];
  return durationMinMonths > 0 && durationMaxMonths >= durationMinMonths
    ? { durationMinMonths, durationMaxMonths }
    : undefined;
}

const countWords = (text: string, words: RegExp) =>
  text.match(words)?.length ?? 0;

export const guessLanguage = (text: string) =>
  countWords(text, /\b(the|and|with|you|your|for|to|of|a|in|or)\b/gi) >
  countWords(text, /\b(dan|yang|untuk|dengan|di|ke|kamu|atau|dari|bisa)\b/gi)
    ? "en"
    : "id";

export function parseId(text?: string | string[]) {
  const id = Number(text);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
}
