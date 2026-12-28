// Situs karier bersama: tiap perusahaan punya folder atau subdomain sendiri
const sharedByFolder = [
  "boards.greenhouse.io",
  "job-boards.greenhouse.io",
  "jobs.lever.co",
  "jobs.ashbyhq.com",
  "apply.workable.com",
  "careers.smartrecruiters.com",
  "jobs.smartrecruiters.com",
];
const sharedBySubdomain =
  /\.(recruitee\.com|workable\.com|breezy\.hr|bamboohr\.com|myworkdayjobs\.com|teamtailor\.com|talentics\.id|freshteam\.com|zohorecruit\.com|github\.io|gitlab\.io|vercel\.app|netlify\.app|pages\.dev|web\.app|wordpress\.com|blogspot\.com|wixsite\.com|notion\.site)$/;

// Yang menandai satu situs perusahaan, misalnya lumbungkode.co.id untuk karier.lumbungkode.co.id
export function siteOf(address: string) {
  const { hostname, pathname } = new URL(address);
  const host = hostname.replace(/^www\./, "");
  if (sharedByFolder.includes(host)) {
    return `${host}/${pathname.split("/")[1] ?? ""}`.toLowerCase();
  }
  if (sharedBySubdomain.test(host)) return host;
  const labels = host.split(".");
  const hasSecondLevel =
    labels.at(-1)?.length === 2 &&
    /^(ac|biz|co|com|desa|edu|gov|go|mil|my|net|or|org|sch|web)$/.test(
      labels.at(-2) ?? "",
    );
  return labels.slice(hasSecondLevel ? -3 : -2).join(".");
}
