import { lookup as resolveName } from "node:dns/promises";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { BlockList, type LookupFunction } from "node:net";
import robotsParser from "robots-parser";
import { jobBoardOf, parseWebAddress } from "../lib/job-input.ts";
import { siteOf } from "../lib/site-of.ts";

const BOT_NAME = "MagangJelasBot";
const MAX_REDIRECTS = 5;
const pageKind = {
  accept: "text/html,text/plain;q=0.9",
  maxBytes: 3_000_000,
};
const imageKind = {
  accept: "image/webp,image/png,image/svg+xml,image/jpeg",
  maxBytes: 2_000_000,
};
const MAX_CRAWL_DELAY_SECONDS = 60;

// forbidden: situsnya melarang. gone: halamannya sudah dihapus. skipped: tidak boleh kita buka.
type Reason = "forbidden" | "unreadable" | "gone" | "skipped";

export class SiteError extends Error {
  reason: Reason;
  // Alamat akhirnya sesudah pengalihan, kalau halamannya sempat menjawab
  url?: string;

  constructor(reason: Reason, message: string, url?: string) {
    super(message);
    this.name = "SiteError";
    this.reason = reason;
    this.url = url;
  }
}

const internalNetworks = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  internalNetworks.addSubnet(address, prefix);
}
const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");
// Teredo, contoh dokumentasi, dan 6to4 bisa memuat alamat dalam jaringan
for (const [address, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
] as const) {
  internalNetworks.addSubnet(address, prefix, "ipv6");
}

export const isPublicAddress = (address: string, family: number) =>
  family === 6
    ? publicIpv6.check(address, "ipv6") &&
      !internalNetworks.check(address, "ipv6")
    : !internalNetworks.check(address);

type Kind = typeof pageKind;
type Address = { address: string; family: number };

async function resolvePublic(host: string): Promise<Address[]> {
  const addresses = await resolveName(host, { all: true });
  if (!addresses.every((ip) => isPublicAddress(ip.address, ip.family))) {
    throw new SiteError("skipped", "alamatnya mengarah ke jaringan internal");
  }
  return addresses;
}

// Situs kampus boleh jadi petunjuk admin, tetapi tidak dibuka bot
export const isSkippedSite = (address: string) =>
  jobBoardOf(address) !== null ||
  /\.(ac|sch)\.id$|\.edu$/.test(new URL(address).hostname);

// Hanya untuk hasil pencarian, karena perusahaan yang dipantau bisa bernama Bloker
export const soundsLikeJobBoard = (address: string) =>
  /loker|lowker|lowongan|magang/.test(siteOf(address));

export type Page = { url: string; html: string };

export function createSiteReader({
  isBlocked = () => false,
  resolve = resolvePublic,
  pauseMs = 3_000,
}: {
  isBlocked?: (address: string) => boolean;
  resolve?: (host: string) => Promise<Address[]>;
  pauseMs?: number;
} = {}) {
  const userAgent = `${BOT_NAME}/1.0 (+${process.env.APP_URL ?? ""})`;
  const robotsByOrigin = new Map<
    string,
    Promise<ReturnType<typeof robotsParser>>
  >();
  const nextTurns = new Map<string, number>();

  // Alamat yang sudah diperiksa langsung dipakai, supaya tidak bisa diganti sesudahnya
  const lookup: LookupFunction = (host, options, done) => {
    resolve(host).then(
      (addresses) =>
        options.all
          ? done(null, addresses)
          : done(null, addresses[0].address, addresses[0].family),
      (error) => done(error, "", 0),
    );
  };

  async function waitForTurn(host: string, pause: number) {
    const now = Date.now();
    const turn = Math.max(now, nextTurns.get(host) ?? 0);
    nextTurns.set(host, turn + pause);
    if (turn > now) await new Promise((done) => setTimeout(done, turn - now));
  }

  async function request(address: string, pause: number, kind: Kind) {
    if (
      !parseWebAddress(address) ||
      isSkippedSite(address) ||
      isBlocked(address)
    ) {
      throw new SiteError("skipped", "situsnya ada di daftar yang dilewati");
    }
    const url = new URL(address);
    await waitForTurn(url.hostname, pause);

    const { promise, resolve, reject } = Promise.withResolvers<{
      status: number;
      location?: string;
      type: string;
      body: Buffer;
    }>();
    const client = url.protocol === "https:" ? https : http;
    client
      .get(
        url,
        {
          headers: {
            "user-agent": userAgent,
            accept: kind.accept,
            "accept-encoding": "identity",
            "accept-language": "id,en;q=0.8",
          },
          lookup,
          signal: AbortSignal.timeout(20_000),
        },
        (response) =>
          readBody(response, kind.maxBytes).then(
            (body) =>
              resolve({
                status: response.statusCode ?? 0,
                location: response.headers.location,
                type: response.headers["content-type"] ?? "",
                body,
              }),
            reject,
          ),
      )
      .on("error", reject);

    try {
      return await promise;
    } catch (error) {
      if (error instanceof SiteError) throw error;
      const { code, name } = error as { code?: string; name?: string };
      throw new SiteError("unreadable", `tidak tersambung (${code ?? name})`);
    }
  }

  async function follow(
    address: string,
    pauseFor: (address: string) => Promise<number>,
    kind = pageKind,
  ) {
    let current = address;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const answer = await request(current, await pauseFor(current), kind);
      const isRedirect = answer.status >= 300 && answer.status < 400;
      const next = answer.location && URL.parse(answer.location, current);
      if (!isRedirect || !next) return { ...answer, url: current };
      next.hash = "";
      current = next.href;
    }
    throw new SiteError("unreadable", "terlalu banyak pengalihan");
  }

  async function readRobots(origin: string) {
    const address = `${origin}/robots.txt`;
    const { status, body } = await follow(address, async () => pauseMs);
    // Menurut RFC 9309, 4xx berarti tidak ada aturan, sedangkan 5xx berarti jangan dibuka dulu
    if (status >= 500) {
      throw new SiteError("unreadable", `robots.txt menjawab ${status}`);
    }
    return robotsParser(address, status === 200 ? body.toString("utf8") : "");
  }

  async function checkRobots(address: string) {
    const { origin } = new URL(address);
    let robots = robotsByOrigin.get(origin);
    if (!robots) {
      robots = readRobots(origin);
      robotsByOrigin.set(origin, robots);
    }
    const rules = await robots;
    const delay = rules.getCrawlDelay(BOT_NAME) ?? 0;
    if (rules.isDisallowed(address, BOT_NAME)) {
      throw new SiteError("forbidden", "robots.txt melarang");
    }
    if (delay > MAX_CRAWL_DELAY_SECONDS) {
      throw new SiteError("forbidden", "robots.txt meminta jeda terlalu lama");
    }
    return Math.max(pauseMs, delay * 1_000);
  }

  async function open(address: string, kind: Kind) {
    const answer = await follow(address, checkRobots, kind);
    const { status, url } = answer;
    if (status === 404 || status === 410) {
      throw new SiteError("gone", `halamannya menjawab ${status}`, url);
    }
    if (status !== 200) {
      throw new SiteError("unreadable", `halamannya menjawab ${status}`, url);
    }
    return answer;
  }

  async function openPage(address: string): Promise<Page> {
    const { url, type, body } = await open(address, pageKind);
    if (!/html/i.test(type)) {
      throw new SiteError("unreadable", "isinya bukan halaman web");
    }
    return { url, html: decode(body, type) };
  }

  return {
    openPage,
    openImage: async (address: string) => (await open(address, imageKind)).body,
  };
}

async function readBody(response: IncomingMessage, maxBytes: number) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new SiteError("unreadable", "halamannya terlalu besar");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function decode(body: Buffer, type: string) {
  const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return body.toString("utf8");
  }
}
