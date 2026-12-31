// Situs karier bersama: tiap perusahaan punya folder atau subdomain sendiri
const sharedByFolder = [
  "boards.greenhouse.io",
  "job-boards.greenhouse.io",
  "jobs.lever.co",
  "jobs.eu.lever.co",
  "jobs.ashbyhq.com",
  "apply.workable.com",
  "careers.smartrecruiters.com",
  "jobs.smartrecruiters.com",
  "jobs.talentics.id",
  "linktr.ee",
];
const sharedBySubdomain = [
  "recruitee.com",
  "workable.com",
  "breezy.hr",
  "bamboohr.com",
  "myworkdayjobs.com",
  "teamtailor.com",
  "talentics.id",
  "freshteam.com",
  "zohorecruit.com",
  "jobs.personio.com",
  "jobs.personio.de",
  "github.io",
  "gitlab.io",
  "vercel.app",
  "netlify.app",
  "pages.dev",
  "workers.dev",
  "web.app",
  "firebaseapp.com",
  "herokuapp.com",
  "onrender.com",
  "fly.dev",
  "azurewebsites.net",
  "wordpress.com",
  "blogspot.com",
  "wixsite.com",
  "wixstudio.com",
  "webflow.io",
  "framer.website",
  "framer.app",
  "framer.ai",
  "carrd.co",
  "odoo.com",
  "weebly.com",
  "weeblysite.com",
  "squarespace.com",
  "strikingly.com",
  "jimdosite.com",
  "myshopify.com",
  "super.site",
  "canva.site",
  "lovable.app",
  "bubbleapps.io",
  "softr.app",
  "hubspotpagebuilder.com",
  "gitbook.io",
  "substack.com",
  "notion.site",
];

const isShared = (host: string) =>
  sharedBySubdomain.some((service) => host.endsWith(`.${service}`));

// Alamat lengkapnya, misalnya karier.lumbungkode.co.id
export function fullSiteOf(address: string) {
  const { hostname, pathname } = new URL(address);
  const host = hostname.replace(/^www\./, "");
  return sharedByFolder.includes(host)
    ? `${host}/${pathname.split("/")[1] ?? ""}`.toLowerCase()
    : host;
}

// Daftar layanan bersama tidak pernah lengkap, jadi dua subdomain yang sejajar tidak dianggap satu pemilik
export function hasSameOwner(one: string, other: string) {
  const [first, second] = [fullSiteOf(one), fullSiteOf(other)];
  if (first === second) return true;
  return (
    !isShared(first) &&
    !isShared(second) &&
    (first.endsWith(`.${second}`) || second.endsWith(`.${first}`))
  );
}

// Yang menandai satu situs perusahaan, misalnya lumbungkode.co.id untuk karier.lumbungkode.co.id
export function siteOf(address: string) {
  const host = fullSiteOf(address);
  if (host.includes("/") || isShared(host)) return host;
  const labels = host.split(".");
  const hasSecondLevel =
    labels.at(-1)?.length === 2 &&
    /^(ac|biz|co|com|desa|edu|gov|go|mil|my|net|or|org|sch|web)$/.test(
      labels.at(-2) ?? "",
    );
  return labels.slice(hasSecondLevel ? -3 : -2).join(".");
}
