import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import * as intake from "../db/intake.ts";
import { fetchJobs } from "./fetch-jobs.ts";

vi.mock("../db/intake.ts", async (original) => ({
  ...(await original<typeof intake>()),
  listKnownPostings: async () => new Set<string>(),
  listTitles: async () => [],
  listLiveJobs: vi.fn(async () => []),
  listDueOfficialSearches: async () => [],
  listCompanies: vi.fn(),
  companyFetched: vi.fn(),
  companyForbids: vi.fn(),
  companyFailed: vi.fn(),
  addForbiddenCompany: vi.fn(),
  skipPosting: vi.fn(),
  jobsSeen: vi.fn(),
  takeFromDailyLimit: vi.fn(),
  addFoundJob: vi.fn(async () => "added" as const),
}));

const opened: string[] = [];
const work = "Membuat aplikasi kasir React untuk koperasi bersama tim. ";
const server = createServer(({ url = "", headers }, response) => {
  opened.push(`${headers.host?.split(":")[0]}${url}`);
  if (url === "/robots.txt") {
    response.statusCode = 404;
    return response.end();
  }
  const title = url.startsWith("/magang") ? "React Web Intern" : "Beranda";
  response.setHeader("content-type", "text/html");
  response.end(
    `<nav><a href="/karier">Karier</a></nav><main><h1>${title}</h1><p>${work.repeat(8)}</p></main>`,
  );
});
let port: number;
const addressOf = (host: string, path = "/") =>
  `http://${host}.sewabersama.example:${port}${path}`;
const company = (id: number, status: "watched" | "blocked", host: string) =>
  ({
    id,
    name: `Perusahaan ${id}`,
    status,
    websiteUrl: addressOf(host),
    careersUrl: addressOf(host, "/karier"),
    manualReason: null,
  }) as Awaited<ReturnType<typeof intake.listCompanies>>[number];
const run = () =>
  fetchJobs({
    pauseMs: 0,
    resolve: async () => [{ address: "127.0.0.1", family: 4 }],
  });

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  server.close();
});
beforeEach(() => {
  vi.clearAllMocks();
  opened.length = 0;
  for (const key of ["AI_API_KEY", "APIFY_TOKEN", "BRAVE_SEARCH_API_KEY"]) {
    vi.stubEnv(key, "");
  }
  vi.spyOn(console, "log").mockImplementation(() => {});
});

test.each([
  ["tetangganya di layanan yang sama", "peniru"],
  ["peniru yang mengaku memakai alamatnya", "asli"],
])("perusahaan pantauan tetap dibaca setelah %s diblokir", async (_, host) => {
  vi.mocked(intake.listCompanies).mockResolvedValue([
    company(1, "watched", "asli"),
    company(2, "blocked", host),
  ]);
  await run();
  expect(intake.companyFetched).toHaveBeenCalledWith(1);
  expect(intake.companyForbids).not.toHaveBeenCalled();
  expect(opened.some((page) => page.startsWith("peniru"))).toBe(false);
});

test("situs tetangga dari pencarian dibaca dengan halaman depan dan kariernya sendiri", async () => {
  vi.mocked(intake.listCompanies).mockResolvedValue([
    company(1, "watched", "asli"),
  ]);
  vi.mocked(intake.takeFromDailyLimit)
    .mockResolvedValueOnce(1)
    .mockResolvedValue(null);
  vi.stubEnv("BRAVE_SEARCH_API_KEY", "uji");
  vi.stubGlobal("fetch", async () =>
    Response.json({
      web: { results: [{ url: addressOf("peniru", "/magang-web") }] },
    }),
  );
  await run();
  expect(opened).toContain("peniru.sewabersama.example/");
  expect(intake.addFoundJob).toHaveBeenCalledTimes(1);
  expect(vi.mocked(intake.addFoundJob).mock.calls[0][0].company).toMatchObject({
    websiteUrl: addressOf("peniru"),
    careersUrl: addressOf("peniru", "/karier"),
  });
});
