import {
  addForbiddenCompany,
  addFoundJob,
  addFoundLogo,
  companyFailed,
  companyFetched,
  companyForbids,
  type FoundJob,
  isSameCompany,
  isSameSite,
  jobMissing,
  jobsSeen,
  listCompanies,
  listCompaniesWithoutLogo,
  listDueOfficialSearches,
  listKnownPostings,
  listLiveJobs,
  listTitles,
  officialSearchDone,
  skipPosting,
  takeFromDailyLimit,
} from "../db/intake.ts";
import type { companies, foundVia } from "../db/schema.ts";
import { convertLogo } from "../lib/convert-logo.ts";
import { sendEmail } from "../lib/email.ts";
import { logError } from "../lib/log-error.ts";
import { fullSiteOf, hasSameOwner, siteOf } from "../lib/site-of.ts";
import { slugify } from "../lib/slug.ts";
import { dateInWib } from "../lib/wib.ts";
import {
  fetchDailyLinkedIn,
  fetchInitialLinkedIn,
  type LinkedInPosting,
  readLinkedInPay,
} from "./linkedin.ts";
import {
  careersLink,
  cleanAddress,
  forbidsBots,
  internshipLinks,
  isFile,
  isGenericTitle,
  type PageLink,
  type Posting,
  type ReadPage,
  readPage,
  stillLists,
  termsLink,
} from "./read-page.ts";
import { NO_CONTENT, readPosting } from "./read-posting.ts";
import {
  isOtherField,
  mentionsInternship,
  remoteTitle,
  roleGroupsIn,
} from "./read-text.ts";
import { hasAiStopped, startAiRound } from "./read-with-ai.ts";
import { SEARCHES_PER_DAY, searchWeb, searchWords } from "./search.ts";
import {
  createSiteReader,
  isSkippedSite,
  SiteError,
  soundsLikeJobBoard,
} from "./site.ts";

type Company = typeof companies.$inferSelect;

const NOT_A_POSTING = "bukan halaman lowongan";
const MAX_PAGES_PER_COMPANY = 30;
const MAX_PAGES_PER_NEW_SITE = 10;
const MAX_OFFICIAL_PAGES = 3;
const SITES_AT_ONCE = 5;
const MAX_LOGO_TRIES = 5;
const MAX_INITIAL_SEARCHES = 100;

function createTally() {
  const counts = new Map<string, number>();
  return {
    add: (outcome: string) =>
      counts.set(outcome, (counts.get(outcome) ?? 0) + 1),
    toString: () =>
      [...counts].map(([outcome, count]) => `${count} ${outcome}`).join(", ") ||
      "tidak ada",
  };
}
type Tally = ReturnType<typeof createTally>;

const reasonOf = (error: unknown) =>
  error instanceof SiteError ? error.message : null;

export async function fetchJobs(
  siteOptions: Omit<Parameters<typeof createSiteReader>[0], "isBlocked"> = {},
  // Terisi hanya saat pengisian awal: jumlah lowongan LinkedIn yang diambil
  initialLinkedInLimit?: number,
) {
  const isInitialFill = initialLinkedInLimit !== undefined;
  startAiRound(isInitialFill);
  const now = new Date();
  const day = Date.parse(dateInWib(now)) / 86_400_000;
  const known = await listKnownPostings();
  const remoteTitles = new Set(
    (await listTitles()).map(({ title, sourceUrl }) =>
      remoteKey(title, sourceUrl),
    ),
  );
  const allCompanies = await listCompanies();
  const blocked = allCompanies.filter(({ status }) => status === "blocked");
  // Alamat perusahaan pantauan tetap dibaca, walaupun ada peniru yang mengaku memakainya
  const watchedSites = new Set(
    allCompanies
      .filter(({ status }) => status === "watched")
      .flatMap(({ websiteUrl, careersUrl }) => [websiteUrl, careersUrl])
      .flatMap((url) => (url ? fullSiteOf(url) : [])),
  );
  const { openPage, openImage } = createSiteReader({
    ...siteOptions,
    isBlocked: (address) =>
      blocked.some((company) => isSameSite(company, address)) &&
      !watchedSites.has(fullSiteOf(address)),
  });
  const homePages = new Map<string, Promise<ReadPage | null>>();
  const postingLogos = new Map<string, string>();
  const forbiddenSites = new Set<string>();
  const unreachableSites = new Set<string>();

  const officialResults = new Map<string, string[]>();
  const searchTally = createTally();
  let initialSearches = 0;
  const takeSearch = async () =>
    isInitialFill
      ? initialSearches < MAX_INITIAL_SEARCHES
        ? ++initialSearches
        : null
      : takeFromDailyLimit("web_search", SEARCHES_PER_DAY);

  // null berarti jatah pencariannya sudah habis
  async function search(purpose: string, wordsFor: (turn: number) => string) {
    // Hasilnya tidak akan terbaca, jadi jatahnya disimpan
    if (isInitialFill && hasAiStopped()) return null;
    const turn = await takeSearch();
    if (turn === null) return null;
    searchTally.add(purpose);
    return searchWeb(wordsFor(turn));
  }

  async function open(address: string) {
    const page = readPage(await openPage(cleanAddress(address)));
    if (!page.isReadable) {
      throw new SiteError("unreadable", "isinya kosong tanpa JavaScript");
    }
    return page;
  }

  // Syarat situsnya dibaca sebelum isi lowongannya dipakai
  async function checkTerms(page: ReadPage) {
    const site = fullSiteOf(page.url);
    let home = homePages.get(site);
    if (!home) {
      home = openHome(page, site);
      homePages.set(site, home);
    }
    return home;
  }

  async function openHome(page: ReadPage, site: string) {
    const isShared = site.includes("/");
    const homeUrl = new URL("/", page.url).href;
    const home = isShared
      ? null
      : page.url === homeUrl
        ? page
        : await open(homeUrl).catch((error) => {
            if (!(error instanceof SiteError)) throw error;
            if (error.reason === "unreadable") unreachableSites.add(site);
            return null;
          });
    const link = termsLink(page) ?? (home && termsLink(home));
    const terms =
      link &&
      (await openPage(link.url).then(readPage, (error) => {
        if (error instanceof SiteError) return null;
        throw error;
      }));
    if (terms && forbidsBots(terms.allText)) {
      throw new SiteError("forbidden", "syarat situsnya melarang bot");
    }
    return home && withoutContent(home);
  }

  // Disimpan sampai pencariannya selesai, jadi isi halamannya tidak ikut
  const withoutContent = (page: ReadPage): ReadPage => ({
    ...page,
    allText: "",
    links: [careersLink(page) ?? [], termsLink(page) ?? []].flat(),
    postings: [],
    asSinglePosting: () => null,
  });

  async function skip(source: string, reason: string) {
    known.set(source, reason);
    await skipPosting(source, reason);
    return reason;
  }

  // Semua sumber lewat sini: dobel, aturan, lalu antrean. Mengembalikan hasilnya untuk laporan.
  async function consider(
    posting: Posting,
    origin: {
      foundVia: (typeof foundVia.enumValues)[number];
      sourceJobId?: string;
      company: (aiName: string | null) => {
        id?: number;
        name: string | null;
        websiteUrl: string | null;
        careersUrl: string | null;
      };
      // undefined berarti situsnya sedang bermasalah
      mainSiteName?: () => Promise<string | null | undefined>;
      isLinkedInOnly?: boolean;
      findOfficial?: (linkedIn: FoundJob["linkedIn"]) => Promise<string | null>;
      replaces?: number;
      linkedIn?: FoundJob["linkedIn"];
    },
  ) {
    const { title } = posting;
    const sourceJobId = origin.sourceJobId ?? posting.url;
    const source = origin.isLinkedInOnly
      ? `LinkedIn:${sourceJobId}`
      : sourceJobId;
    if (known.has(source)) return "sudah pernah dibaca";
    const key = remoteKey(title, posting.url);
    if (key && !origin.isLinkedInOnly) {
      if (remoteTitles.has(key)) return skip(source, "dobel");
      remoteTitles.add(key);
    }

    const read = await readPosting(posting, origin, now);
    // Tidak dicatat, supaya dibaca AI saat pengisian awalnya diulang
    if (isInitialFill && hasAiStopped()) throw new Error("AI berhenti");
    if (read.unclear !== undefined) return read.unclear;
    if (read.refused !== undefined) return skip(source, read.refused);

    const company = origin.company(read.companyName);
    const name = company.name ?? (await origin.mainSiteName?.());
    if (!name) {
      // Tanpa jawaban AI atau situs utamanya, namanya belum pasti tidak ada. Dicoba lagi nanti.
      return name === null && read.usageIds.length > 0
        ? skip(source, "nama perusahaannya tidak ketemu")
        : "nama perusahaannya belum ketemu";
    }

    // Sesudah saringan, supaya jatah pencarian tidak terbuang
    const official = await origin.findOfficial?.(read.job);
    if (official && official !== "tidak ketemu") {
      await skip(source, "ada di situs resminya");
      return `ketemu di situs resmi (${official})`;
    }

    const outcome = await addFoundJob(
      {
        ...read.job,
        company: { ...company, name },
        sourceJobId,
        foundVia: origin.foundVia,
        needsOfficialSearch: official === null,
        replaces: origin.replaces,
        linkedIn: origin.linkedIn,
      },
      read.usageIds,
    );
    if (outcome === "blocked") return skip(source, "perusahaannya diblokir");
    if (outcome === "duplicate") return skip(source, "dobel");
    known.set(source, null);
    if (posting.logoUrl) {
      postingLogos.set(fullSiteOf(posting.url), posting.logoUrl);
    }
    return "masuk antrean";
  }

  // Satu pembaca untuk semua situs: data JobPosting dulu, lalu tautan bertuliskan magang
  async function collectPostings(
    page: ReadPage,
    maxPages: number,
    accepts: (link: PageLink) => boolean = () => true,
  ) {
    const seen = new Set<string>([cleanAddress(page.url)]);
    const postings = page.postings.map((posting) => ({ posting, page }));
    const links = internshipLinks(page).filter(
      ({ url }) => !postings.some(({ posting }) => posting.url === url),
    );
    const single = postings.length === 0 ? page.asSinglePosting() : null;
    if (single && !isListTitle(single.title, links.length)) {
      postings.push({ posting: single, page });
    }

    let opened = 0;
    const unread: string[] = [];
    for (const link of links) {
      if (seen.has(link.url)) continue;
      seen.add(link.url);
      if (isSkippedSite(link.url) || !accepts(link)) continue;
      if (
        known.has(link.url) ||
        isOtherField(link.text) ||
        opened === maxPages
      ) {
        if (known.get(link.url) !== NOT_A_POSTING) unread.push(link.url);
        continue;
      }
      opened++;
      try {
        const sub = await open(link.url);
        const more = internshipLinks(sub).filter(
          ({ url }) => !seen.has(url) && !isSkippedSite(url),
        );
        const only =
          sub.postings.length === 0
            ? sub.asSinglePosting()
            : sub.postings.length === 1
              ? sub.postings[0]
              : null;
        const isList =
          sub.postings.length === 0 &&
          more.length > 0 &&
          (!only || isListTitle(only.title, more.length));
        if (isList) links.push(...more);
        else if (only || sub.postings.length > 1) {
          const found = only ? [{ ...only, url: link.url }] : sub.postings;
          const owner = withoutContent(sub);
          postings.push(...found.map((posting) => ({ posting, page: owner })));
        } else if (!isGenericTitle(link.text)) {
          await skip(link.url, NOT_A_POSTING);
        }
      } catch (error) {
        const reason = reasonOf(error);
        if (!reason) throw error;
        unread.push(link.url);
        console.warn(
          `${fullSiteOf(link.url)}: satu halaman dilewati, ${reason}`,
        );
      }
    }
    // Satu situs tidak boleh menghabiskan jatah AI
    let fresh = 0;
    const kept = withIds(postings).filter(
      ({ sourceJobId }) => known.has(sourceJobId) || ++fresh <= maxPages,
    );
    return { postings: kept, seen, unread };
  }

  // Beberapa lowongan bisa ditulis di satu halaman yang sama
  function withIds(postings: { posting: Posting; page: ReadPage }[]) {
    return postings.map(({ posting, page }) => {
      const isShared =
        postings.filter((other) => other.posting.url === posting.url).length >
        1;
      return {
        posting,
        page,
        sourceJobId: isShared
          ? `${posting.url}#${slugify(posting.title)}`
          : posting.url,
      };
    });
  }

  async function readCompany(company: Company, tally: Tally) {
    const careersUrl = company.careersUrl ?? "";
    const page = await open(careersUrl);
    await checkTerms(page);
    const { postings, seen } = await collectPostings(
      page,
      MAX_PAGES_PER_COMPANY,
    );
    for (const { posting, sourceJobId } of postings) {
      seen.add(posting.url).add(sourceJobId);
      try {
        tally.add(
          await consider(posting, {
            foundVia: "careers_page",
            sourceJobId,
            company: () => ({
              id: company.id,
              name: company.name,
              websiteUrl: company.websiteUrl,
              careersUrl,
            }),
          }),
        );
      } catch (error) {
        logError(`${company.name}: satu lowongan gagal disimpan`, error);
      }
    }
    await checkMissing(company, seen, tally);
    await companyFetched(company.id);
  }

  async function checkMissing(
    company: Company,
    seen: Set<string>,
    tally: Tally,
  ) {
    const seenIds: number[] = [];
    for (const job of await listLiveJobs(company.id)) {
      if (seen.has(job.sourceJobId)) {
        seenIds.push(job.id);
        continue;
      }
      try {
        const page = await open(job.sourceUrl);
        if (stillLists(page, job.title)) {
          seenIds.push(job.id);
          continue;
        }
      } catch (error) {
        if (!(error instanceof SiteError)) throw error;
        // Halaman yang sedang bermasalah belum tentu lowongannya hilang
        if (error.reason !== "gone") continue;
      }
      if (await jobMissing(job.id)) tally.add("mungkin sudah tutup");
    }
    await jobsSeen(seenIds);
  }

  async function readWatchedCompanies() {
    const watched = allCompanies.filter(
      ({ status, careersUrl, manualReason }) =>
        status === "watched" && careersUrl && !manualReason,
    );
    for (const company of watched) {
      const tally = createTally();
      try {
        await readCompany(company, tally);
        console.log(`${company.name}: ${tally}`);
      } catch (error) {
        const reason = reasonOf(error);
        if (!reason) {
          logError(`${company.name}: gagal diproses`, error);
          continue;
        }
        console.warn(`${company.name}: tidak dibaca, ${reason}`);
        if (
          error instanceof SiteError &&
          ["forbidden", "skipped"].includes(error.reason)
        ) {
          await companyForbids(company.id);
        } else if (await companyFailed(company.id, now)) {
          await tellAdmin(company);
        }
      }
    }
  }

  async function readNewSite(address: string, tally: Tally) {
    const page = await open(address);
    const home = await checkTerms(page);
    const { postings, unread } = await collectPostings(
      page,
      MAX_PAGES_PER_NEW_SITE,
    );
    const employers = new Set(
      postings.flatMap(({ posting }) => posting.companyName ?? []),
    );
    if (employers.size > 2) {
      tally.add("situs loker lain");
      return;
    }
    // Satu situs lain bisa jadi situs karier milik perusahaan ini. Lebih dari satu berarti perusahaannya berbeda-beda
    const isElsewhere = (other: { url: string }) =>
      !hasSameOwner(other.url, page.url);
    const otherSites = new Set(
      postings
        .filter((found) => isElsewhere(found.page))
        .map((found) => fullSiteOf(found.page.url)),
    );
    // Tautan yang tidak terbaca hari ini ikut dihitung, supaya pemiliknya tidak berubah saat dicoba lagi
    for (const url of unread) {
      if (otherSites.size !== 1) break;
      if (otherSites.has(fullSiteOf(url))) continue;
      const target = await open(url).catch((error) => {
        if (error instanceof SiteError) return { url: error.url ?? url };
        throw error;
      });
      // Lowongan yang sudah tutup sering dialihkan ke daftarnya, jadi yang dikenal tidak dinilai lagi
      const isPosting =
        !("postings" in target) ||
        known.has(url) ||
        target.postings.length > 0 ||
        target.asSinglePosting();
      if (isPosting && isElsewhere(target)) {
        otherSites.add(fullSiteOf(target.url));
      }
    }
    const hasManyOwners = otherSites.size > 1;
    for (const { posting, sourceJobId, page: source } of postings) {
      const isOthers = hasManyOwners && isElsewhere(source);
      let sourceHome = home;
      if (isOthers) {
        try {
          sourceHome = await checkTerms(source);
        } catch (error) {
          const reason = reasonOf(error);
          if (!reason) throw error;
          await addForbiddenSite(source.url);
          tally.add(await skip(sourceJobId, `dilewati karena ${reason}`));
          continue;
        }
      }
      tally.add(
        await consider(posting, {
          foundVia: "web_search",
          sourceJobId,
          company: (aiName) =>
            ownerOf(isOthers ? source : page, sourceHome, posting, aiName),
          mainSiteName: () => nameOnMainSite(isOthers ? source : page),
        }),
      );
    }
    if (postings.length === 0) tally.add("tanpa lowongan magang");
  }

  const isFamiliar = (address: string) =>
    allCompanies.some(
      (company) =>
        isSameSite(company, address) &&
        (company.status !== "new" || company.manualReason),
    );

  async function addForbiddenSite(address: string) {
    const site = fullSiteOf(address);
    if (forbiddenSites.has(site) || isFamiliar(address)) return;
    forbiddenSites.add(site);
    await addForbiddenCompany(site, homeOf(address));
  }

  // Halaman karier di alamat seperti partner.dot.co.id kadang tidak menulis nama perusahaannya
  async function nameOnMainSite({ url }: ReadPage) {
    const site = fullSiteOf(url);
    const mainSite = siteOf(url);
    // Di layanan bersama keduanya sama, jadi nama layanannya tidak terpakai
    if (mainSite !== site && careersSubdomain.test(site)) {
      const address = new URL("/", url);
      address.hostname = mainSite;
      try {
        const page = await open(address.href);
        await checkTerms(page);
        const name = page.siteName ?? nameInTitle(page);
        if (name) return name;
      } catch (error) {
        if (!(error instanceof SiteError)) throw error;
        if (error.reason === "unreadable") return undefined;
      }
    }
    return unreachableSites.has(site) ? undefined : null;
  }

  function ownerOf(
    page: ReadPage,
    home: ReadPage | null,
    posting: Posting,
    aiName: string | null,
  ) {
    const careers = (home && careersLink(home)) ?? careersLink(page);
    return {
      name:
        posting.companyName ??
        aiName ??
        page.siteName ??
        home?.siteName ??
        nameInTitle(page) ??
        null,
      websiteUrl: homeOf(page.url),
      careersUrl: careers?.url ?? page.url,
    };
  }

  async function searchNewCompanies() {
    const tally = createTally();
    const visited = new Set<string>();
    let searches = 0;
    try {
      for (; ; searches++) {
        const results = await search("perusahaan baru", (turn) =>
          searchWords(day, turn),
        );
        if (!results) break;
        while (results.length > 0) {
          await Promise.all(results.splice(0, SITES_AT_ONCE).map(visitResult));
        }
      }
    } finally {
      console.log(`Pencarian perusahaan baru, ${searches} pencarian: ${tally}`);
    }

    async function visitResult(address: string) {
      const site = fullSiteOf(address);
      if (isSkippedSite(address) || soundsLikeJobBoard(address))
        return tally.add("aplikasi loker atau medsos");
      if (isFile(address)) return tally.add("berkas, bukan halaman");
      if (visited.has(site)) return;
      visited.add(site);
      if (isFamiliar(address)) return tally.add("sudah dikenal");
      try {
        await readNewSite(address, tally);
      } catch (error) {
        const reason = reasonOf(error);
        if (!reason) {
          logError(`${site}: gagal diproses`, error);
          return;
        }
        tally.add(`dilewati karena ${reason}`);
        if (error instanceof SiteError && error.reason === "forbidden") {
          await addForbiddenSite(address);
        }
      }
    }
  }

  // Mencari halaman resmi satu lowongan LinkedIn. null berarti jatah pencariannya habis.
  async function findOfficialPage(
    wanted: { title: string; companyName: string; applyUrl: string },
    { replaces, linkedIn }: Pick<FoundJob, "replaces" | "linkedIn">,
  ) {
    const hasAddress =
      URL.canParse(wanted.applyUrl) &&
      !isSkippedSite(wanted.applyUrl) &&
      !soundsLikeJobBoard(wanted.applyUrl);
    const words = `${wanted.companyName} ${wanted.title} karier`;
    const results = hasAddress
      ? [wanted.applyUrl]
      : process.env.BRAVE_SEARCH_API_KEY
        ? (officialResults.get(words) ??
          (await search("halaman resmi", () => words)))
        : null;
    if (!results) return null;
    // Lowongan yang sama sering tayang beberapa kali di LinkedIn
    officialResults.set(words, results);

    const candidates = results
      .filter(
        (address) =>
          !isSkippedSite(address) &&
          (hasAddress || isSiteOf(wanted.companyName, address)),
      )
      .slice(0, MAX_OFFICIAL_PAGES);
    for (const address of candidates) {
      try {
        const page = await open(address);
        const home = await checkTerms(page);
        const { postings } = await collectPostings(
          page,
          MAX_OFFICIAL_PAGES,
          (link) => isSimilar(link.text, wanted.title),
        );
        const match =
          postings.find(({ posting }) => isSimilar(posting.title, wanted.title))
            ?.posting ??
          (stillLists(page, wanted.title)
            ? page.asSinglePosting(wanted.title)
            : null);
        if (!match) continue;
        const outcome = await consider(match, {
          foundVia: "linkedin",
          company: () => ({
            ...ownerOf(page, home, match, null),
            name: wanted.companyName,
            // Tautan lamaran diisi pemasang lowongan, jadi bisa mengarah ke mana saja
            isNameInSite: isNamedAfter(wanted.companyName, page.url),
          }),
          replaces,
          linkedIn,
        });
        if (outcome !== NO_CONTENT) return outcome;
      } catch (error) {
        const reason = reasonOf(error);
        if (!reason) throw error;
        console.warn(`${fullSiteOf(address)}: tidak dibaca, ${reason}`);
      }
    }
    return "tidak ketemu";
  }

  async function considerLinkedIn(item: LinkedInPosting) {
    const source = `LinkedIn:${item.id}`;
    const url = `https://www.linkedin.com/jobs/view/${item.id}`;
    if (known.has(source) || known.has(url)) return "sudah pernah dibaca";
    if (!mentionsInternship(item.title)) {
      return skip(source, "bukan lowongan magang");
    }
    const company = allCompanies.find(({ name }) =>
      isSameCompany(name, item.companyName),
    );
    if (company?.status === "blocked") {
      return skip(source, "perusahaannya diblokir");
    }
    if (isOtherField(item.title)) return skip(source, "bukan IT");

    // Judul di LinkedIn sering sedikit berbeda dari judul di situs perusahaannya
    const isOnSite =
      company &&
      (await listLiveJobs(company.id)).some((job) =>
        isSimilar(job.title, item.title),
      );
    if (isOnSite) return skip(source, "dobel");

    const isWatched = company?.status === "watched";
    const mayHaveOfficialPage =
      item.applyType.toUpperCase().includes("EXTERNAL") && !isWatched;

    return consider(
      {
        url,
        title: item.title,
        text: `${item.location}\n${item.description}`,
        companyName: item.companyName,
        publishedOn: item.postedDate,
        isAbroad: false,
        logoUrl: null,
        ...readLinkedInPay(item.salary),
      },
      {
        foundVia: "linkedin",
        sourceJobId: item.id,
        isLinkedInOnly: true,
        findOfficial: mayHaveOfficialPage
          ? (linkedIn) =>
              findOfficialPage(item, { linkedIn }).catch((error) => {
                logError(`LinkedIn ${item.id}: situs resminya gagal`, error);
                return null;
              })
          : undefined,
        company: () => ({
          name: item.companyName,
          websiteUrl: null,
          careersUrl: null,
        }),
      },
    );
  }

  async function searchLeftOvers() {
    for (const { job, company } of await listDueOfficialSearches()) {
      if (company.status === "watched") {
        await officialSearchDone(job.id);
        continue;
      }
      const outcome = await findOfficialPage(
        { title: job.title, companyName: company.name, applyUrl: "" },
        { replaces: job.id },
      );
      if (outcome === null) return;
      await officialSearchDone(job.id);
    }
  }

  async function readLinkedIn() {
    if (!isInitialFill && !(await takeFromDailyLimit("linkedin", 1))) {
      console.log("LinkedIn: sudah diambil hari ini");
      return;
    }
    const items = isInitialFill
      ? fetchInitialLinkedIn(initialLinkedInLimit)
      : await fetchDailyLinkedIn(day);
    const tally = createTally();
    let count = 0;
    for await (const item of items) {
      if (isInitialFill && hasAiStopped()) {
        console.warn("LinkedIn: dihentikan karena AI berhenti");
        break;
      }
      count++;
      try {
        tally.add(await considerLinkedIn(item));
      } catch (error) {
        logError(`LinkedIn ${item.id}: gagal diproses`, error);
      }
    }
    console.log(`LinkedIn, ${count} hasil: ${tally}`);
  }

  async function findOfficialSite(companyName: string) {
    const results = await search(
      "situs untuk logo",
      () => `${companyName} situs resmi`,
    );
    return (
      results &&
      (results.find(
        (address) =>
          !isSkippedSite(address) && isNamedAfter(companyName, address),
      ) ??
        "")
    );
  }

  async function findLogo(website: string) {
    const site = fullSiteOf(website);
    // Ikon di layanan bersama milik layanannya, bukan milik perusahaannya
    if (site.includes("/")) return null;
    const home =
      (await homePages.get(site)) ??
      readPage(await openPage(new URL("/", website).href));
    await checkTerms(home);
    const addresses = [postingLogos.get(site) ?? [], home.logos].flat();
    for (const address of addresses.slice(0, MAX_LOGO_TRIES)) {
      try {
        const logo = await convertLogo(await openImage(address));
        if (logo) return logo;
      } catch (error) {
        if (!(error instanceof SiteError)) throw error;
      }
    }
    return null;
  }

  // Dicari sekali per perusahaan. Sesudahnya admin yang bisa menggantinya
  async function findLogos() {
    const tally = createTally();
    for (const company of await listCompaniesWithoutLogo()) {
      const source = `Logo:${company.name}`;
      if (known.has(source)) continue;
      const website =
        company.websiteUrl ??
        (process.env.BRAVE_SEARCH_API_KEY
          ? await findOfficialSite(company.name)
          : null);
      if (website === null) {
        tally.add("menunggu jatah pencarian");
        continue;
      }
      let outcome = "situs resminya tidak ketemu";
      if (website) {
        try {
          const logo = await findLogo(website);
          if (logo) await addFoundLogo(company.id, logo);
          outcome = logo ? "ketemu" : "tidak ada logo yang bisa dipakai";
        } catch (error) {
          const reason = reasonOf(error);
          if (!reason) {
            logError(`${company.name}: logo gagal dicari`, error);
            continue;
          }
          outcome = `dilewati karena ${reason}`;
        }
      }
      tally.add(await skip(source, outcome));
    }
    console.log(`Logo perusahaan: ${tally}`);
  }

  async function run(name: string, source: () => Promise<void>) {
    try {
      await source();
    } catch (error) {
      logError(`${name} gagal, dicoba lagi besok`, error);
    }
  }

  await run("Halaman karier", readWatchedCompanies);
  if (process.env.BRAVE_SEARCH_API_KEY) {
    await run("Pencarian halaman resmi", searchLeftOvers);
  }
  if (process.env.APIFY_TOKEN) await run("LinkedIn", readLinkedIn);
  // Sebelum pencarian perusahaan baru, yang selalu menghabiskan jatah pencarian
  await run("Logo perusahaan", findLogos);
  if (process.env.BRAVE_SEARCH_API_KEY) {
    await run("Pencarian perusahaan baru", searchNewCompanies);
    await run("Logo perusahaan", findLogos);
    console.log(`Pencarian Brave: ${searchTally}`);
  }
}

// “Magang di Lumbung Kode” dengan banyak tautan magang adalah daftar, bukan lowongan
const isListTitle = (title: string, linkCount: number) =>
  linkCount >= 3 && roleGroupsIn(title).length === 0;

function remoteKey(title: string, address: string) {
  const name = remoteTitle(title);
  return name && `${fullSiteOf(address)} ${name}`;
}

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/\b(magang|interns?|internships?|program|the|and|dan)\b/g, " ")
    .split(/[^\p{L}\d+#]+/u)
    .filter(Boolean);

function isSimilar(one: string, other: string) {
  const [first, second] = [new Set(words(one)), new Set(words(other))];
  if (first.size === 0 || second.size === 0) return false;
  const shared = [...first].filter((word) => second.has(word)).length;
  return shared / Math.min(first.size, second.size) >= 0.6;
}

const commonWords =
  /^(indonesia|teknologi|technolog(y|ies)|digital|group|global|media|solusi|solutions?|systems?|software|studio|internasional|international)$/;
const nameWords = (companyName: string) =>
  words(companyName).filter(
    (word) => word.length > 3 && !commonWords.test(word),
  );
// Subdomain lain bisa milik penyewa di layanan bersama, bukan milik situs utamanya
const careersSubdomain =
  /^(careers?|jobs?|karir|karier|magang|internships?|recruitment|rekrutmen|partner)\./;
const siteLetters = (address: string) =>
  siteOf(address).replace(/[^a-z\d]/g, "");

const isSiteOf = (companyName: string, address: string) =>
  nameWords(companyName).some((word) => siteLetters(address).includes(word));

// Lebih ketat, karena logo yang salah lebih buruk daripada inisial
function isNamedAfter(companyName: string, address: string) {
  const [first] = nameWords(companyName);
  return first !== undefined && siteLetters(address).includes(first);
}

// Situs karier bersama punya halaman depan sendiri untuk tiap perusahaan
function homeOf(address: string) {
  const [, folder = ""] = fullSiteOf(address).split("/");
  return new URL(`/${folder}`, address).href;
}

// Judul tab juga memuat kota atau nama bagian, jadi hanya yang sama dengan alamatnya yang dipakai
function nameInTitle({ title, url }: ReadPage) {
  const site = siteOf(url);
  const owner = site.includes("/") ? site.split("/")[1] : site.split(".")[0];
  return title
    .split(/\s+[|–—-]\s+/)
    .find((part) => part && isSameCompany(part, owner));
}

async function tellAdmin(company: Company) {
  try {
    await sendEmail({
      to: process.env.ADMIN_EMAIL ?? "",
      subject: `Halaman karier ${company.name} tidak terbaca`,
      text: `Halaman karier ${company.name} gagal dibaca tiga hari berturut-turut, jadi sekarang dicek manual.

Halamannya: ${company.careersUrl}
Ubah alamatnya di sini kalau sudah pindah: ${process.env.APP_URL}/admin/perusahaan/${company.id}`,
    });
  } catch (error) {
    logError(`Email tentang ${company.name} gagal dikirim`, error);
  }
}
