import * as cheerio from "cheerio";
import type { ChildNode, Element } from "domhandler";
import { cleanLine, jobBoardOf } from "../lib/job-input.ts";
import { hasSameOwner, siteOf } from "../lib/site-of.ts";
import { dateInWib } from "../lib/wib.ts";
import {
  cityIn,
  type Fields,
  mentionsInternship,
  roleGroupsIn,
  workModeIn,
} from "./read-text.ts";
import { type Page, SiteError } from "./site.ts";

const MAX_TEXT = 20_000;
const MIN_TEXT = 200;
const MAX_DEPTH = 5_000;

export type Posting = {
  url: string;
  title: string;
  text: string;
  companyName: string | null;
  publishedOn: string | null;
  isAbroad: boolean;
  logoUrl: string | null;
  // Data JobPosting dari situsnya sendiri, dipakai lebih dulu daripada hasil bacaan
  facts: Partial<Omit<Fields, "evidence">>;
  evidence: Fields["evidence"];
};

export type PageLink = { url: string; text: string };

export function cleanAddress(address: string) {
  const url = new URL(address);
  url.hash = "";
  for (const name of [...url.searchParams.keys()]) {
    if (/^(utm_|fbclid|gclid|ref$|source$|src$|gh_src)/i.test(name)) {
      url.searchParams.delete(name);
    }
  }
  return url.href;
}

const flatTags = new Set(
  "area base br col embed hr img input link meta source track wbr p li option td th tr dt dd".split(
    " ",
  ),
);

// cheerio bisa macet bermenit-menit di halaman yang tagnya bertumpuk ribuan
// lapis, jadi tumpukannya dihitung kasar dulu
function load(html: string) {
  const open = new Map<string, number>();
  let depth = 0;
  for (const [, slash, tag] of html.matchAll(/<(\/?)([a-z][^\s/>]*)/gi)) {
    const name = tag.toLowerCase();
    const count = open.get(name) ?? 0;
    if (flatTags.has(name) || (slash && count === 0)) continue;
    open.set(name, count + (slash ? -1 : 1));
    depth += slash ? -1 : 1;
    if (depth > MAX_DEPTH) {
      throw new SiteError("unreadable", "susunan halamannya tidak wajar");
    }
  }
  return cheerio.load(html);
}

const hiddenTags = new Set(
  "script style noscript template svg iframe button select input textarea".split(
    " ",
  ),
);
const outsideTags = new Set("nav header footer aside form".split(" "));
const blockTags = new Set(
  "div section article main table tr dl dt dd blockquote pre header footer form".split(
    " ",
  ),
);

// Ditelusuri sekali jalan, supaya halaman yang sangat panjang tidak membuat worker macet
function writeText(
  $: cheerio.CheerioAPI,
  area: string,
  isSkipped: (node: Element) => boolean = () => false,
) {
  const parts: string[] = [];
  const visit = (node: ChildNode) => {
    if (node.type === "text") parts.push(node.data);
    if (!("children" in node) || !("name" in node)) return;
    const { name, attribs } = node;
    if (
      hiddenTags.has(name) ||
      "hidden" in attribs ||
      attribs["aria-hidden"] === "true" ||
      isSkipped(node)
    ) {
      return;
    }
    const [before, after] =
      name === "br"
        ? ["\n", ""]
        : name === "li"
          ? ["\n• ", "\n"]
          : /^h[1-6]$/.test(name)
            ? ["\n\n", "\n"]
            : /^(p|ul|ol)$/.test(name)
              ? ["\n\n", "\n\n"]
              : blockTags.has(name)
                ? ["\n", "\n"]
                : ["", ""];
    parts.push(before);
    for (const child of node.children) visit(child);
    parts.push(after);
  };
  for (const node of $(area).first().toArray()) visit(node);

  return parts
    .join("")
    .replaceAll("\0", "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^[•·▪●]\s*/gm, "- ")
    .replace(/^[*–-] ?(?=\S)/gm, "- ")
    .replace(/^- *$/gm, "")
    .replace(/\n{2,}(?=- )/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const htmlToText = (html: string) => writeText(load(html), "body");

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const listOf = (value: unknown) =>
  (Array.isArray(value) ? value : [value]).filter(isObject);
const textOf = (value: unknown) =>
  typeof value === "string" || typeof value === "number"
    ? cleanLine(String(value))
    : "";
const typesOf = ({ "@type": type }: Json) =>
  (Array.isArray(type) ? type : [type]).map(String);

function jsonLdIn($: cheerio.CheerioAPI, wantedType: RegExp) {
  const found: Json[] = [];
  const visit = (value: unknown, depth: number) => {
    if (depth > 6) return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
    } else if (isObject(value)) {
      if (typesOf(value).some((type) => wantedType.test(type)))
        found.push(value);
      else for (const item of Object.values(value)) visit(item, depth + 1);
    }
  };
  $('script[type="application/ld+json"]').each((_, script) => {
    try {
      visit(
        JSON.parse(
          $(script)
            .text()
            .replace(/[\n\r\t]/g, " "),
        ),
        0,
      );
    } catch {
      // Data yang rusak diabaikan, halamannya masih bisa dibaca sebagai teks
    }
  });
  return found;
}

function imageAddress(value: unknown, pageUrl: string) {
  const [image] = Array.isArray(value) ? value : [value];
  const address = textOf(
    isObject(image) ? (image.url ?? image.contentUrl) : image,
  );
  const url = address ? URL.parse(address, pageUrl) : null;
  return url && /^https?:$/.test(url.protocol) ? url.href : null;
}

// Ukuran yang tertulis di “sizes”. SVG selalu cukup besar
const iconSize = ({ href = "", sizes = "" }: Element["attribs"]) =>
  /\.svg(\?|$)/i.test(href) || /any/i.test(sizes)
    ? Number.POSITIVE_INFINITY
    : Math.max(
        0,
        ...sizes.split(/\s+/).map((size) => Number.parseInt(size, 10) || 0),
      );

function logosIn($: cheerio.CheerioAPI, pageUrl: string) {
  const icons = (rel: string) =>
    $(`link[rel~="${rel}" i][href]`)
      .toArray()
      .sort((one, other) => iconSize(other.attribs) - iconSize(one.attribs))
      .map(({ attribs }) => attribs.href);
  const addresses = [
    // Kalau sama dengan “image”, sering kali isinya foto, bukan logo
    ...jsonLdIn($, /(Organization|Corporation|Business)$/).flatMap(
      ({ logo, image }) =>
        imageAddress(logo, pageUrl) === imageAddress(image, pageUrl)
          ? []
          : [logo],
    ),
    ...icons("apple-touch-icon"),
    ...icons("icon"),
  ].flatMap((image) => imageAddress(image, pageUrl) ?? []);
  return [...new Set(addresses)];
}

const isoDate = (value: unknown) => {
  const text = textOf(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const date = new Date(text);
  return /^\d{4}-/.test(text) && !Number.isNaN(date.getTime())
    ? dateInWib(date)
    : null;
};

const payUnits: Record<string, "hour" | "month"> = {
  HOUR: "hour",
  MONTH: "month",
};

function readSalary(posting: Json) {
  const [salary] = listOf(posting.baseSalary);
  const [value] = listOf(salary?.value);
  const amounts = [
    value?.minValue ?? value?.value,
    value?.maxValue ?? value?.value,
  ].map(Number);
  const currency = textOf(salary?.currency).toUpperCase();
  const unit = textOf(value?.unitText).toUpperCase();
  const [payMin, payMax] = amounts;
  if (
    !amounts.every(
      (pay) => Number.isInteger(pay) && pay > 0 && pay <= 2_000_000_000,
    ) ||
    payMax < payMin ||
    !["IDR", "USD", "SGD"].includes(currency)
  ) {
    return null;
  }
  return {
    quote: `Data JobPosting: baseSalary ${payMin}–${payMax} ${currency} per ${unit}`,
    pay: payUnits[unit]
      ? { payMin, payMax, payCurrency: currency, payPeriod: payUnits[unit] }
      : null,
  };
}

function asPosting(data: Json, page: Page): Posting | null {
  const title = textOf(data.title).slice(0, 200);
  if (!title) return null;
  // Sebagian situs menulis kodenya dua kali, jadi muncul “\\n” atau “<p>” sebagai teks
  let text = htmlToText(String(data.description ?? "").replaceAll("\\n", "\n"));
  if (/<\/?(p|ul|li|br|div)\b/i.test(text)) text = htmlToText(text);

  const address = URL.parse(textOf(data.url), page.url);
  const ownPage =
    address &&
    /^https?:$/.test(address.protocol) &&
    hasSameOwner(address.href, page.url)
      ? address.href
      : page.url;
  const places = listOf(data.jobLocation).map(
    (location) => listOf(location.address)[0] ?? {},
  );
  const countries = places
    .map(({ addressCountry }) =>
      textOf(
        isObject(addressCountry) ? addressCountry.name : addressCountry,
      ).toLowerCase(),
    )
    .filter(Boolean);
  const isRemote = textOf(data.jobLocationType) === "TELECOMMUTE";
  const placeText = places
    .map(({ addressLocality, addressRegion }) =>
      [textOf(addressLocality), textOf(addressRegion)].join(", "),
    )
    .join("\n");
  const salary = readSalary(data);
  const closesAt = isoDate(data.validThrough);

  return {
    url: cleanAddress(ownPage),
    title,
    text: text.slice(0, MAX_TEXT),
    companyName:
      textOf(listOf(data.hiringOrganization)[0]?.name).slice(0, 100) || null,
    publishedOn: isoDate(data.datePosted),
    logoUrl: imageAddress(listOf(data.hiringOrganization)[0]?.logo, page.url),
    isAbroad:
      !isRemote &&
      countries.length > 0 &&
      !countries.some((country) =>
        ["id", "idn", "indonesia"].includes(country),
      ),
    facts: {
      ...(cityIn(placeText) && { city: cityIn(placeText) }),
      ...(salary?.pay ?? {}),
      ...(closesAt && { closesAt }),
    },
    evidence: {
      ...(salary && { pay: salary.quote }),
      ...(closesAt && {
        closesAt: `Data JobPosting: validThrough ${closesAt}`,
      }),
    },
  };
}

const isNews = ($: cheerio.CheerioAPI) =>
  $('script[type="application/ld+json"]')
    .toArray()
    .some((script) =>
      /"@type"\s*:\s*\[?\s*"(NewsArticle|BlogPosting)"/.test($(script).text()),
    );

const isInternship = (data: Json) =>
  mentionsInternship(textOf(data.title)) ||
  [data.employmentType].flat().some((type) => /intern/i.test(String(type)));

const fillerWords =
  /(?<!\p{L})(program|kesempatan|peluang|lowongan|karir|karier|kerja|info|informasi|daftar|lihat|semua|sekarang|gabung|bergabung|bersama|kami|di|untuk|mahasiswa|career|careers|jobs?|opportunit(?:y|ies)|openings?|positions?|apply|now|view|see|all|our|join|us|the|for|students?|and|dan|hub|page|home|detail|details|more|selengkapnya|fresh|graduates?|\d+)(?!\p{L})/giu;

// Judul seperti “Program Magang” menandai daftar, bukan satu lowongan
export function isGenericTitle(title: string) {
  if (roleGroupsIn(title).length > 0) return false;
  const rest = title
    .replace(
      /(?<!\p{L})(magang|interns?|internships?|pemagangan)(?!\p{L})/giu,
      " ",
    )
    .replace(fillerWords, " ")
    .replace(/[^\p{L}]/gu, "");
  return rest === "";
}

const modeLabels =
  /^(- )?(on-?site|wfo|hybrid|remote|wfh)\s*([•·|,(–-].{0,40})?$/gim;

export function readPage(page: Page) {
  const $ = load(page.html);
  const siteName = cleanLine(
    $('meta[property="og:site_name"]').attr("content") ?? "",
  ).slice(0, 100);
  const allText = cleanLine(writeText($, "body"));
  const pageTitle = cleanLine($("title").first().text());

  const links = $("a[href]")
    .toArray()
    .flatMap((anchor): PageLink[] => {
      const url = URL.parse($(anchor).attr("href") ?? "", page.url);
      if (!url || !/^https?:$/.test(url.protocol)) return [];
      return [
        {
          url: cleanAddress(url.href),
          text: cleanLine(
            $(anchor).text() ||
              $(anchor).attr("aria-label") ||
              $(anchor).attr("title") ||
              "",
          ).slice(0, 200),
        },
      ];
    });

  const allPostings = jsonLdIn($, /^JobPosting$/);
  const postings = allPostings
    .filter(isInternship)
    .flatMap((data) => asPosting(data, page) ?? []);

  const [only] = postings;
  if (postings.length === 1 && workModeIn(only.text) === "unknown") {
    // Sebagian situs menulis mode kerjanya hanya di bawah judul, tidak di data JobPosting
    const top = readSinglePosting($, page, pageTitle, only.title)?.text;
    const labels = top?.slice(0, 400).match(modeLabels) ?? [];
    const workMode = workModeIn(labels.join("\n"));
    if (workMode !== "unknown") only.facts.workMode = workMode;
  }

  return {
    url: page.url,
    title: pageTitle,
    siteName: siteName || null,
    allText: `${pageTitle} ${allText}`,
    links,
    postings,
    logos: logosIn($, page.url),
    // Halaman yang isinya baru muncul setelah JavaScript berjalan
    isReadable: allPostings.length > 0 || allText.length >= MIN_TEXT,
    asSinglePosting: (knownTitle?: string) =>
      readSinglePosting($, page, pageTitle, knownTitle),
  };
}

export type ReadPage = ReturnType<typeof readPage>;

function readSinglePosting(
  $: cheerio.CheerioAPI,
  page: Page,
  pageTitle: string,
  knownTitle?: string,
): Posting | null {
  if (archiveTitle.test(cleanLine($("h1").first().text()))) return null;
  // Judul tab biasanya diikuti nama situsnya
  const withoutSite = (text: string) => text.split(/\s+[|–—]\s+/)[0];
  const titles = [
    $("h1").first().text(),
    withoutSite($('meta[property="og:title"]').attr("content") ?? ""),
    withoutSite(pageTitle),
    $("h2").first().text(),
  ].map((title) => cleanLine(title).slice(0, 200));
  const title =
    knownTitle ??
    titles.find((text) => mentionsInternship(text) && !isGenericTitle(text));
  if (!title) return null;

  if (isNews($)) return null;
  const isOutside = (node: Element) =>
    outsideTags.has(node.name) ||
    (node.name === "a" && node.attribs.href?.startsWith("#")) ||
    (node.name === "h1" && cleanLine($(node).text()).startsWith(title));
  const texts = ["main", "[role=main]", "article", "body"].map((area) =>
    writeText($, area, isOutside),
  );
  const employer = $(
    '[itemprop="hiringOrganization"] [itemprop="name"]',
  ).first();
  const postedOn = $('[itemprop="datePosted"]').first();
  return {
    url: cleanAddress(page.url),
    title,
    text: withoutLeftovers(
      texts.find((text) => text.length >= MIN_TEXT) ?? texts[3],
    ).slice(0, MAX_TEXT),
    companyName:
      cleanLine(employer.attr("content") ?? employer.text()).slice(0, 100) ||
      null,
    publishedOn:
      isoDate(postedOn.attr("content") ?? postedOn.attr("datetime")) ??
      isoDate(
        $('meta[property="article:published_time"]').attr("content") ??
          /"datePublished"\s*:\s*"([^"]+)"/.exec($.html())?.[1],
      ),
    isAbroad: false,
    logoUrl: null,
    facts: {},
    evidence: {},
  };
}

// Daftar tulisan dengan label yang sama, bukan satu lowongan
const archiveTitle = /^(tag|label|category|kategori|archives?|arsip)\s*:/i;

const leftoverHeading =
  /^(((karier|karir|lowongan|posisi|artikel) (lain(nya)?|serupa|terkait))|(related|similar|other|more) (jobs|posts|articles|openings|positions)|leave a (comment|reply)|tinggalkan (komentar|balasan)|share( to| this)?|bagikan( ke)?|follow us)\b.{0,20}$/im;

// Lowongan lain dan kolom komentar di bawahnya bukan isi lowongan ini
function withoutLeftovers(text: string) {
  const start = text.search(leftoverHeading);
  return start >= MIN_TEXT ? text.slice(0, start).trim() : text;
}

export const isFile = (address: string) =>
  /\.(pdf|docx?|jpe?g|png|webp|zip)$/i.test(new URL(address).pathname);

export const internshipLinks = ({ links, url }: ReadPage) => [
  ...new Map(
    links
      .filter(
        (link) =>
          link.url !== cleanAddress(url) &&
          !isFile(link.url) &&
          (mentionsInternship(link.text) ||
            mentionsInternship(
              decodeURIComponentSafe(new URL(link.url).pathname),
            )),
      )
      .map((link) => [link.url, link]),
  ).values(),
];

function decodeURIComponentSafe(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export const termsLink = ({ links, url }: ReadPage) =>
  links.find(
    (link) =>
      siteOf(link.url) === siteOf(url) &&
      (/\b(syarat|ketentuan|terms|tos)\b/i.test(link.text) ||
        /(syarat|ketentuan|terms|\btos\b)/i.test(new URL(link.url).pathname)),
  );

export const forbidsBots = (termsText: string) =>
  /\b(robots?|bots?|crawlers?|crawling|spiders?|scrap(e|er|ers|ing)|data mining|perayap(an)?|automated (means|scripts?|queries|access)|(sarana|cara|skrip) (yang )?otomatis)\b/i.test(
    termsText,
  );

const careersWords =
  /\b(karir|karier|careers?|jobs|lowongan|join us|bergabung|work with us|we.?re hiring)\b/i;

export const careersLink = ({ links, url }: ReadPage) =>
  links.find(
    (link) =>
      hasSameOwner(link.url, url) &&
      !jobBoardOf(link.url) &&
      (careersWords.test(link.text) ||
        careersWords.test(new URL(link.url).pathname)),
  );

const closedWords =
  /(no longer accepting|position (has been|is) (filled|closed)|(lowongan|posisi)( ini)? (sudah|telah) (di)?tutup|sudah tidak tersedia|job (is )?no longer available|expired job)/i;
const lettersOnly = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\d]+/gu, " ");

export const stillLists = (page: ReadPage, title: string) =>
  lettersOnly(page.allText).includes(lettersOnly(title).trim()) &&
  !closedWords.test(page.allText);
