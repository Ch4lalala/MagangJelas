import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { hasSameOwner, siteOf } from "../lib/site-of.ts";
import {
  createSiteReader,
  isPublicAddress,
  isSkippedSite,
  soundsLikeJobBoard,
} from "./site.ts";

const opened: string[] = [];
const server = createServer(({ url = "", headers }, response) => {
  const host = headers.host?.split(":")[0];
  opened.push(`${host}${url}`);
  if (url === "/robots.txt") {
    response.statusCode = host === "rusak.example" ? 500 : 200;
    return response.end("User-agent: *\nDisallow: /rahasia");
  }
  if (url === "/pindah") {
    response.writeHead(302, { location: "/rahasia" });
    return response.end();
  }
  if (url === "/ke-linkedin") {
    response.writeHead(302, { location: "https://www.linkedin.com/jobs" });
    return response.end();
  }
  if (url === "/ke-dalam") {
    response.writeHead(302, { location: `http://127.0.0.1:${port}/karier` });
    return response.end();
  }
  if (url === "/besar.png") return response.end(Buffer.alloc(2_000_001));
  if (url === "/hilang") response.statusCode = 404;
  response.setHeader("content-type", "text/html");
  response.end(headers["user-agent"]);
});
let port: number;

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  server.close();
});

const { openPage, openImage } = createSiteReader({
  isBlocked: (address) => new URL(address).hostname === "diblokir.example",
  resolve: async () => [{ address: "127.0.0.1", family: 4 }],
  pauseMs: 0,
});
const open = (path: string, host = "lumbung.example") =>
  openPage(`http://${host}:${port}${path}`);

test("halaman dibuka dengan nama bot yang jujur", async () => {
  expect((await open("/karier")).html).toMatch(/^MagangJelasBot\/1\.0 \(\+/);
});

test.each([
  ["/rahasia", "lumbung.example", "forbidden"],
  ["/pindah", "lumbung.example", "forbidden"],
  ["/hilang", "lumbung.example", "gone"],
  ["/ke-linkedin", "lumbung.example", "skipped"],
  ["/ke-dalam", "lumbung.example", "skipped"],
  ["/karier", "diblokir.example", "skipped"],
  ["/karier", "rusak.example", "unreadable"],
])("%s di %s ditolak: %s", async (path, host, reason) => {
  await expect(open(path, host)).rejects.toMatchObject({ reason });
});

test.each([
  ["/rahasia/logo.png", "forbidden"],
  ["/ke-linkedin", "skipped"],
  ["/besar.png", "unreadable"],
])("gambar %s ditolak: %s", async (path, reason) => {
  await expect(
    openImage(`http://lumbung.example:${port}${path}`),
  ).rejects.toMatchObject({ reason });
});

test("yang dilarang benar-benar tidak pernah dibuka", () => {
  expect(opened).not.toContain("lumbung.example/rahasia");
  expect(opened.some((page) => page.startsWith("diblokir"))).toBe(false);
  expect(opened).not.toContain("rusak.example/karier");
});

test.each([
  ["https://lowkerjogja.co.id/tag/magang/", true],
  ["https://magangjogja.com/", true],
  ["https://lowongan.lumbungkode.co.id/web-intern", false],
  ["https://lumbungkode.co.id/lowongan/magang-web", false],
])(
  "situs loker dikenali dari namanya, halaman lowongan perusahaan tidak: %s",
  (address, isJobBoard) => {
    expect(soundsLikeJobBoard(address)).toBe(isJobBoard);
  },
);

test.each([
  ["https://dealls.com/robots.txt", false],
  ["https://dealls.com/karir/dealls-yc-w22", false],
  ["https://dealls.com/loker/web-intern~dealls-yc-w22", false],
  ["https://dealls.com/loker/web-intern~lumbung-kode", true],
  ["https://dealls.com/karir/lumbung-kode", true],
  ["https://dealls.com/karir", true],
  ["https://glints.com/", true],
])(
  "di Dealls hanya lowongan perusahaan lain yang dilewati: %s",
  (address, isSkipped) => {
    expect(isSkippedSite(address)).toBe(isSkipped);
  },
);

test("nama yang mengarah ke jaringan sendiri ditolak", async () => {
  const { openPage: readSite } = createSiteReader({ pauseMs: 0 });
  await expect(readSite(`http://127.0.0.1:${port}/`)).rejects.toMatchObject({
    reason: "skipped",
  });
});

test.each([
  ["8.8.8.8", 4, true],
  ["127.0.0.1", 4, false],
  ["10.0.0.5", 4, false],
  ["169.254.169.254", 4, false],
  ["172.20.0.2", 4, false],
  ["2606:4700::1111", 6, true],
  ["::1", 6, false],
  ["fd00::1", 6, false],
  ["::ffff:10.0.0.5", 6, false],
])("alamat %s", (address, family, isPublic) => {
  expect(isPublicAddress(address, family)).toBe(isPublic);
});

test.each([
  ["https://karier.lumbung.co.id/web", "lumbung.co.id"],
  ["https://www.lumbung.com/", "lumbung.com"],
  ["https://jobs.lever.co/Lumbung/123", "jobs.lever.co/lumbung"],
  ["https://lumbung.recruitee.com/o/web", "lumbung.recruitee.com"],
])("situs dari %s", (address, site) => {
  expect(siteOf(address)).toBe(site);
});

test.each([
  ["https://karier.lumbung.id/", "https://www.lumbung.id/web", true],
  ["https://lumbung.id/", "https://karier.lumbung.id/web", true],
  ["https://asli.webflow.io/", "https://peniru.webflow.io/", false],
  [
    "https://asli.layananbaru.example/",
    "https://peniru.layananbaru.example/",
    false,
  ],
  ["https://jobs.lever.co/Asli/1", "https://jobs.lever.co/peniru/1", false],
  ["https://lumbung.id/", "https://penipulumbung.id/", false],
  ["https://www.odoo.com/", "https://peniru.odoo.com/", false],
])("pemilik %s dan %s sama: %s", (one, other, isSame) => {
  expect(hasSameOwner(one, other)).toBe(isSame);
});

test.each([
  "webflow.io",
  "framer.website",
  "carrd.co",
  "odoo.com",
  "herokuapp.com",
  "firebaseapp.com",
  "weebly.com",
  "super.site",
  "myshopify.com",
  "jobs.personio.com",
])("situs lain di %s tidak ikut diblokir", (service) => {
  expect(siteOf(`https://asli.${service}/`)).toBe(`asli.${service}`);
});
