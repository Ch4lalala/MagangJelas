import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import * as intake from "../db/intake.ts";
import { fetchJobs } from "./fetch-jobs.ts";

vi.mock("../db/intake.ts", async (original) => ({
  ...(await original<typeof intake>()),
  listKnownPostings: vi.fn(async () => new Map<string, string | null>()),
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
  listCompaniesWithoutLogo: vi.fn(async () => []),
  addFoundLogo: vi.fn(),
  addAiUsage: async () => 1,
  aiCost: vi.fn(async () => 0),
}));

const opened: string[] = [];
const work = "Membuat aplikasi kasir React untuk koperasi bersama tim. ";
const pages: Record<string, string> = {};
const redirects: Record<string, string> = {};
const brokenPages = new Set<string>();
const aiReply = (skills: string[]) =>
  Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({
            isInternship: true,
            isIt: true,
            isPaid: null,
            asksFee: false,
            isOpenToIndonesia: null,
            companyName: null,
            city: null,
            workMode: "unknown",
            durationMinMonths: null,
            durationMaxMonths: null,
            payQuote: null,
            payPeriod: null,
            postedOn: null,
            closesAt: null,
            closesAtQuote: null,
            roleGroups: [],
            skills,
            sourceLanguage: "id",
            description: null,
          }),
        },
      },
    ],
    usage: { prompt_tokens: 1, completion_tokens: 1 },
  });
const server = createServer(({ url = "", headers }, response) => {
  const page = `${headers.host?.split(":")[0]}${url}`;
  opened.push(page);
  response.setHeader("content-type", "text/html");
  if (url === "/robots.txt") {
    response.statusCode = 404;
    return response.end();
  }
  if (url === "/logo.svg") {
    return response.end(
      '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><circle cx="4" cy="4" r="3" fill="#0a5"/></svg>',
    );
  }
  if (redirects[page]) {
    response.writeHead(302, { location: redirects[page] });
    return response.end();
  }
  if (brokenPages.has(page)) {
    response.statusCode = 503;
    return response.end();
  }
  if (pages[page]) return response.end(pages[page]);
  const title = url.includes("/magang") ? "React Web Intern" : "Beranda";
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
const run = (initialLinkedInLimit?: number) =>
  fetchJobs(
    {
      pauseMs: 0,
      resolve: async () => [{ address: "127.0.0.1", family: 4 }],
    },
    initialLinkedInLimit,
  );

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
  pages["peniru.sewabersama.example/magang-web"] =
    `<meta property="og:site_name" content="PT Uji"><nav><a href="/karier">Karier</a></nav><main><h1>React Web Intern</h1><p>${work.repeat(8)}</p></main>`;
  await run();
  expect(opened).toContain("peniru.sewabersama.example/");
  expect(intake.addFoundJob).toHaveBeenCalledTimes(1);
  expect(vi.mocked(intake.addFoundJob).mock.calls[0][0].company).toMatchObject({
    websiteUrl: addressOf("peniru"),
    careersUrl: addressOf("peniru", "/karier"),
  });
});

test.each([
  ["judulpanjang", "Karier | PT Judul Panjang", "PT Judul Panjang"],
  ["judulpanjang", "Karier | PT Maju Uji", undefined],
  ["juduldua", "Jakarta - PT Awan Uji", undefined],
  ["infoloker", "PT Infoloker", undefined],
])("nama perusahaan di %s dari judul tab: %s", async (host, rest, name) => {
  vi.mocked(intake.listCompanies).mockResolvedValue([]);
  vi.mocked(intake.takeFromDailyLimit)
    .mockResolvedValueOnce(1)
    .mockResolvedValue(null);
  vi.stubEnv("BRAVE_SEARCH_API_KEY", "uji");
  pages[`${host}.example/magang-web`] =
    `<title>React Web Intern | ${rest}</title><main><h1>React Web Intern</h1><p>${work.repeat(8)}</p></main>`;
  vi.stubGlobal("fetch", async () =>
    Response.json({
      web: { results: [{ url: `http://${host}.example:${port}/magang-web` }] },
    }),
  );
  await run();
  delete pages[`${host}.example/magang-web`];
  expect(vi.mocked(intake.addFoundJob).mock.calls[0]?.[0].company.name).toBe(
    name,
  );
});

test.each([
  ["karier.lumbung.example", "", "nama situs utamanya", "Lumbung Indonesia"],
  ["penyewa.lumbung.example", "", "dicatat", undefined],
  ["jobs.lever.co", "", "dicatat", undefined],
  ["jobs.eu.lever.co", "", "dicatat", undefined],
  ["jobs.ashbyhq.com", "", "dicatat", undefined],
  ["jobs.smartrecruiters.com", "", "dicatat", undefined],
  ["careers.smartrecruiters.com", "", "dicatat", undefined],
  ["jobs.talentics.id", "", "dicatat", undefined],
  ["karier.sawah.example", "", "dicatat", undefined],
  ["karier.sawah.example", "AI", "dicoba lagi", undefined],
  ["karier.lumbung.example", "lumbung.example/", "dicoba lagi", undefined],
  [
    "penyewa.lumbung.example",
    "penyewa.lumbung.example/",
    "dicoba lagi",
    undefined,
  ],
])(
  "lowongan tanpa nama di %s, yang sedang mati: %s, hasilnya %s",
  async (host, broken, outcome, name) => {
    vi.mocked(intake.listCompanies).mockResolvedValue([]);
    vi.mocked(intake.takeFromDailyLimit)
      .mockResolvedValueOnce(1)
      .mockResolvedValue(null);
    for (const key of ["BRAVE_SEARCH_API_KEY", "AI_API_KEY", "AI_MODEL"]) {
      vi.stubEnv(key, "uji");
    }
    vi.stubEnv("AI_BASE_URL", "https://ai.example");
    vi.stubEnv("AI_MONTHLY_LIMIT_USD", "3");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const siteWithName = host.endsWith(".example") ? "lumbung.example" : host;
    pages[`${siteWithName}/`] =
      `<title>Lumbung Indonesia - Kami senang membuat web</title><meta property="og:site_name" content="Lumbung Indonesia"><main><p>${work.repeat(8)}</p></main>`;
    brokenPages.add(broken);
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("brave")) {
        return Response.json({
          web: { results: [{ url: `http://${host}:${port}/acme/magang-web` }] },
        });
      }
      return broken === "AI"
        ? new Response(null, { status: 503 })
        : aiReply(["React"]);
    });
    await run();
    delete pages[`${siteWithName}/`];
    brokenPages.clear();
    expect(vi.mocked(intake.addFoundJob).mock.calls[0]?.[0].company.name).toBe(
      name,
    );
    expect(intake.skipPosting).toHaveBeenCalledTimes(
      outcome === "dicatat" ? 1 : 0,
    );
  },
);

test("satu halaman yang menautkan lowongan beberapa perusahaan dicatat atas nama masing-masing", async () => {
  vi.mocked(intake.listCompanies).mockResolvedValue([]);
  vi.mocked(intake.takeFromDailyLimit)
    .mockResolvedValueOnce(1)
    .mockResolvedValue(null);
  vi.stubEnv("BRAVE_SEARCH_API_KEY", "uji");
  const at = (host: string) => `http://${host}.example:${port}/`;
  const job = (name: string, postedOn: string) =>
    `<main><h1>React Web Intern</h1><p>${work.repeat(8)}</p>
    <div itemprop="hiringOrganization"><meta itemprop="name" content="${name}"></div>
    <meta itemprop="datePosted" content="${postedOn}T04:58:41.669Z"></main>`;
  pages["kumpulan.example/daftar"] =
    `<meta property="og:site_name" content="Kumpulan"><main><h1>Info</h1><p>${work.repeat(8)}</p>
    ${["pendek", "bumi", "lama", "larang"].map((host) => `<a href="${at(host)}magang-web">Magang ${host}</a>`).join("")}</main>`;
  redirects["pendek.example/magang-web"] = `${at("awan")}magang-web`;
  const today = new Date().toISOString().slice(0, 10);
  pages["awan.example/magang-web"] = job("PT Awan", today);
  pages["bumi.example/magang-web"] = job("PT Bumi", today);
  pages["lama.example/magang-web"] = job("PT Awan", "2024-05-27");
  pages["larang.example/magang-web"] =
    `${job("", today)}<a href="/syarat">Syarat</a>`;
  pages["larang.example/syarat"] =
    `<p>Dilarang memakai bot untuk mengambil isi situs ini.</p>`;
  vi.stubGlobal("fetch", async () =>
    Response.json({ web: { results: [{ url: `${at("kumpulan")}daftar` }] } }),
  );
  await run();
  expect(
    vi.mocked(intake.addFoundJob).mock.calls.map(([{ company }]) => company),
  ).toEqual([
    {
      name: "PT Awan",
      websiteUrl: at("awan"),
      careersUrl: `${at("awan")}karier`,
    },
    {
      name: "PT Bumi",
      websiteUrl: at("bumi"),
      careersUrl: `${at("bumi")}karier`,
    },
  ]);
  expect(intake.skipPosting).toHaveBeenCalledWith(
    `${at("lama")}magang-web`,
    "tayang lebih dari 90 hari tanpa tanggal tutup",
  );
  expect(intake.skipPosting).toHaveBeenCalledWith(
    `${at("larang")}magang-web`,
    "dilewati karena syarat situsnya melarang bot",
  );
  expect(vi.mocked(intake.addForbiddenCompany).mock.calls).toEqual([
    ["larang.example", at("larang")],
  ]);
});

test("lowongan di satu situs karier luar tetap milik perusahaan yang menautkannya", async () => {
  vi.mocked(intake.listCompanies).mockResolvedValue([]);
  vi.mocked(intake.takeFromDailyLimit)
    .mockResolvedValueOnce(1)
    .mockResolvedValue(null);
  vi.stubEnv("BRAVE_SEARCH_API_KEY", "uji");
  pages["pemilik.example/daftar"] =
    `<meta property="og:site_name" content="PT Pemilik"><main><h1>Karier</h1><p>${work.repeat(8)}</p><a href="http://layanan.example:${port}/magang-web">React Web Intern</a></main>`;
  vi.stubGlobal("fetch", async () =>
    Response.json({
      web: { results: [{ url: `http://pemilik.example:${port}/daftar` }] },
    }),
  );
  await run();
  expect(
    vi.mocked(intake.addFoundJob).mock.calls.map(([{ company }]) => company),
  ).toMatchObject([
    { name: "PT Pemilik", websiteUrl: `http://pemilik.example:${port}/` },
  ]);
});

test.each([
  ["sudah dikenal", "satunama.example/magang-web", "Magang Web", undefined],
  ["dikenal dan sudah tutup", "satunama.example/", "Magang Web", undefined],
  ["bukan halaman lowongan", "satunama.example/", "Magang Web", "Artikel"],
  ["dikenal dan dialihkan", "artikel.example/ke/1", "Magang Web", undefined],
  ["dialihkan lalu hilang", "artikel.example/ke/2", "Magang Web", undefined],
  ["sedang mati", "satunama.example/mati", "Magang Web", undefined],
  ["bukan IT", "satunama.example/magang-web", "Accounting Intern", undefined],
  ["ke situs yang sama", "polos.example/magang-lain", "Magang", "Artikel"],
  ["ke halamannya sendiri", "artikel.example/magang-1", "Magang", "Artikel"],
  ["dialihkan ke situs yang sama", "pendek.example/1", "Magang", "Artikel"],
])(
  "lowongan tanpa nama di artikel yang tautan lainnya %s",
  async (state, other, text, name) => {
    vi.mocked(intake.listCompanies).mockResolvedValue([]);
    vi.mocked(intake.takeFromDailyLimit)
      .mockResolvedValueOnce(1)
      .mockResolvedValue(null);
    vi.stubEnv("BRAVE_SEARCH_API_KEY", "uji");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const at = (address: string) =>
      `http://${address.replace("/", `:${port}/`)}`;
    if (state !== "sedang mati" && state !== "bukan IT") {
      vi.mocked(intake.listKnownPostings).mockResolvedValueOnce(
        new Map([
          [
            at(other),
            state === "bukan halaman lowongan" ? state : "tidak dibayar",
          ],
        ]),
      );
    }
    pages["artikel.example/daftar"] =
      `<meta property="og:site_name" content="Artikel"><main><h1>Info</h1><p>${work.repeat(8)}</p>
      <a href="${at(other)}">${text}</a><a href="${at("polos.example/magang-web")}">Magang React</a></main>`;
    redirects["artikel.example/ke/1"] = at("satunama.example/magang-web");
    redirects["artikel.example/ke/2"] = at("satunama.example/mati");
    redirects["pendek.example/1"] = at("polos.example/magang-lain");
    brokenPages.add("satunama.example/mati");
    vi.stubGlobal("fetch", async () =>
      Response.json({
        web: { results: [{ url: at("artikel.example/daftar") }] },
      }),
    );
    await run();
    brokenPages.clear();
    expect(
      vi.mocked(intake.addFoundJob).mock.calls.map(([job]) => job.company.name),
    ).toEqual(name ? [name] : []);
  },
);

test("perusahaan pantauan yang alamatnya memuat kata loker tetap dibaca", async () => {
  const careersUrl = `http://blokermedia.example:${port}/magang-web`;
  vi.mocked(intake.listCompanies).mockResolvedValue([
    { ...company(1, "watched", "asli"), websiteUrl: careersUrl, careersUrl },
  ]);
  await run();
  expect(intake.companyFetched).toHaveBeenCalledWith(1);
  expect(intake.addFoundJob).toHaveBeenCalledTimes(1);
});

const postingPage = (title: string, datePosted: string) =>
  `<script type="application/ld+json">${JSON.stringify({
    "@type": "JobPosting",
    title,
    datePosted,
    employmentType: "INTERN",
    description: `<p>${work.repeat(8)}</p>`,
  })}</script>`;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

test("yang bukan IT dan yang lama tanpa tanggal tutup tidak masuk antrean", async () => {
  vi.mocked(intake.listCompanies).mockResolvedValue([
    company(1, "watched", "asli"),
  ]);
  pages["asli.sewabersama.example/karier"] = [
    postingPage("React Web Intern", daysAgo(100)),
    postingPage("Media Monitoring Intern", daysAgo(1)),
    postingPage("Android Intern", daysAgo(1)),
  ].join("");
  await run();
  delete pages["asli.sewabersama.example/karier"];
  expect(
    vi.mocked(intake.addFoundJob).mock.calls.map(([{ title }]) => title),
  ).toEqual(["Android Intern"]);
  expect(
    vi.mocked(intake.skipPosting).mock.calls.map(([, reason]) => reason),
  ).toEqual(["tayang lebih dari 90 hari tanpa tanggal tutup", "bukan IT"]);
});

test("logo diambil dari situs resmi, dan dicari sekali saja", async () => {
  vi.mocked(intake.listCompanies).mockResolvedValue([]);
  vi.mocked(intake.listCompaniesWithoutLogo).mockResolvedValue([
    company(1, "watched", "asli"),
    company(2, "watched", "polos"),
  ]);
  pages["asli.sewabersama.example/"] =
    '<link rel="icon" sizes="32x32" href="/kecil.png"><link rel="icon" href="/logo.svg">';
  await run();
  expect(vi.mocked(intake.addFoundLogo).mock.calls.map(([id]) => id)).toEqual([
    1,
  ]);
  expect(opened).not.toContain("asli.sewabersama.example/kecil.png");
  expect(
    opened.filter((page) => page === "asli.sewabersama.example/"),
  ).toHaveLength(1);
  expect(vi.mocked(intake.skipPosting).mock.calls).toEqual([
    ["Logo:Perusahaan 1", "ketemu"],
    ["Logo:Perusahaan 2", "tidak ada logo yang bisa dipakai"],
  ]);
});

test("satu situs yang rusak tidak menghentikan pencarian logo berikutnya", async () => {
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(intake.listCompanies).mockResolvedValue([]);
  vi.mocked(intake.listCompaniesWithoutLogo).mockResolvedValue([
    company(1, "watched", "rusak"),
    company(2, "watched", "asli"),
  ]);
  pages["rusak.sewabersama.example/"] = "<div>".repeat(10_000);
  pages["asli.sewabersama.example/"] = '<link rel="icon" href="/logo.svg">';
  await run();
  expect(vi.mocked(intake.addFoundLogo).mock.calls.map(([id]) => id)).toEqual([
    2,
  ]);
  expect(vi.mocked(intake.skipPosting).mock.calls).toEqual([
    ["Logo:Perusahaan 2", "ketemu"],
  ]);
  expect(errors.mock.calls.map(([context]) => context)).toEqual([
    "Perusahaan 1: logo gagal dicari:",
  ]);
});

test("pengisian awal membagi jatahnya, dan berhenti tanpa mencatat saat AI mati", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(intake.listCompanies).mockResolvedValue([]);
  vi.mocked(intake.listCompaniesWithoutLogo).mockResolvedValue([]);
  vi.stubEnv("APIFY_TOKEN", "uji");
  vi.stubEnv("BRAVE_SEARCH_API_KEY", "uji");
  const asked: { limit: number; datePosted: string }[] = [];
  let searches = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.includes("brave")) {
      searches++;
      return Response.json({});
    }
    if (url.includes("ai.example")) return new Response("", { status: 503 });
    const input = JSON.parse(String(init.body));
    // Kata kunci pertama hasilnya sedikit, jadi sisanya untuk yang lain
    const count = asked.push(input) === 1 ? 1 : input.limit;
    return Response.json(
      Array.from({ length: count }, (_, index) => ({
        id: asked.length * 1000 + index,
        title: "React Web Intern",
        companyName: `PT Uji ${asked.length} ${index}`,
      })),
    );
  });

  await run(50);
  expect(asked.map(({ limit }) => limit)).toEqual([
    5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4,
  ]);
  expect(new Set(asked.map(({ datePosted }) => datePosted))).toEqual(
    new Set(["r2592000"]),
  );
  expect(intake.addFoundJob).toHaveBeenCalledTimes(50);
  expect(searches).toBe(100);
  expect(intake.takeFromDailyLimit).not.toHaveBeenCalled();

  vi.mocked(intake.addFoundJob).mockClear();
  vi.stubEnv("AI_API_KEY", "uji");
  vi.stubEnv("AI_BASE_URL", "https://ai.example");
  vi.stubEnv("AI_MODEL", "uji");
  await run(50);
  expect(searches).toBe(100);
  expect(vi.mocked(intake.addFoundJob).mock.calls.length).toBeLessThan(3);
  expect(intake.skipPosting).not.toHaveBeenCalled();
});

test("halaman resmi hanya dicari untuk temuan LinkedIn yang lolos saringan", async () => {
  vi.mocked(intake.listCompanies).mockResolvedValue([]);
  vi.mocked(intake.listCompaniesWithoutLogo).mockResolvedValue([]);
  vi.mocked(intake.takeFromDailyLimit).mockResolvedValue(1);
  vi.stubEnv("APIFY_TOKEN", "uji");
  vi.stubEnv("BRAVE_SEARCH_API_KEY", "uji");
  const posting = {
    title: "React Web Intern",
    applyType: "EXTERNAL",
    description: work,
  };
  const searched: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes("apify")) {
      return Response.json([
        { ...posting, id: 1, companyName: "Kasirku", salary: "2M IDR/month" },
        { ...posting, id: 2, companyName: "Kasirku" },
        { ...posting, id: 3, companyName: "Ditolak", description: "Unpaid." },
        {
          ...posting,
          id: 4,
          companyName: "Nirsitus",
          salary: "IDR 2,000,000.00/mo - IDR 4,000,000.00/mo",
        },
      ]);
    }
    const words = new URL(url).searchParams.get("q") ?? "";
    if (!words.endsWith("karier")) {
      vi.mocked(intake.takeFromDailyLimit).mockResolvedValue(null);
      return Response.json({});
    }
    searched.push(words);
    return Response.json({
      web: {
        results: words.startsWith("Kasirku")
          ? [{ url: `http://kasirku.example:${port}/magang-web` }]
          : [],
      },
    });
  });
  await run();
  expect(searched).toEqual([
    "Kasirku React Web Intern karier",
    "Nirsitus React Web Intern karier",
  ]);
  expect(
    vi
      .mocked(intake.addFoundJob)
      .mock.calls.map(([{ company, sourceUrl }]) => [company.name, sourceUrl]),
  ).toEqual([
    ["Kasirku", `http://kasirku.example:${port}/magang-web`],
    ["Nirsitus", "https://www.linkedin.com/jobs/view/4"],
  ]);
  expect(vi.mocked(intake.addFoundJob).mock.calls[0][0]).toMatchObject({
    payMin: null,
    linkedIn: { payMin: 2_000_000, evidence: { pay: "IDR 2 juta/month" } },
  });
  expect(vi.mocked(intake.addFoundJob).mock.calls[1][0]).toMatchObject({
    payMin: 2_000_000,
    payMax: 4_000_000,
    payPeriod: "month",
    evidence: { pay: "IDR 2,000,000 - IDR 4,000,000/mo" },
  });
  expect(vi.mocked(intake.skipPosting).mock.calls).toEqual([
    ["LinkedIn:1", "ada di situs resminya"],
    ["LinkedIn:2", "ada di situs resminya"],
    ["LinkedIn:3", "tidak dibayar"],
  ]);
  expect(console.log).toHaveBeenLastCalledWith(
    "Pencarian Brave: 2 halaman resmi, 1 perusahaan baru",
  );
});

test.each([
  ["", "https://www.linkedin.com/jobs/view/1"],
  ["Tugas: merawat komputer kantor.", "http://kasirku.example/magang-web"],
])(
  "halaman resmi tanpa keahlian hanya dipakai kalau memuat tugas: %s",
  async (tasks, source) => {
    vi.mocked(intake.listCompanies).mockResolvedValue([]);
    vi.mocked(intake.takeFromDailyLimit)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValue(null);
    for (const key of ["APIFY_TOKEN", "BRAVE_SEARCH_API_KEY", "AI_API_KEY"]) {
      vi.stubEnv(key, "uji");
    }
    vi.stubEnv("AI_BASE_URL", "https://ai.example");
    vi.stubEnv("AI_MODEL", "uji");
    vi.stubEnv("AI_MONTHLY_LIMIT_USD", "3");
    pages["kasirku.example/magang-web"] =
      `<main><h1>React Web Intern</h1><p>${tasks} ${"Situs ini memakai cookie. ".repeat(12)}</p></main>`;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (url.includes("apify")) {
        return Response.json([
          {
            id: 1,
            title: "React Web Intern",
            companyName: "Kasirku",
            applyType: "EXTERNAL",
            description: work,
          },
        ]);
      }
      if (url.includes("brave")) {
        return Response.json({
          web: {
            results: [{ url: `http://kasirku.example:${port}/magang-web` }],
          },
        });
      }
      const isEmpty = String(init.body).includes("memakai cookie");
      return aiReply(isEmpty ? [] : ["React"]);
    });
    await run();
    delete pages["kasirku.example/magang-web"];
    expect(
      vi
        .mocked(intake.addFoundJob)
        .mock.calls.map(([job]) => job.sourceUrl.replace(`:${port}`, "")),
    ).toEqual([source]);
  },
);

test.each([
  ["tiket.com", "tiketdotcom.wd3.myworkdayjobs.com", true],
  ["Flipuji", "lamar-cepat.example", false],
])(
  "tautan lamaran %s ke %s: alamatnya memuat nama perusahaan %s",
  async (companyName, host, isNameInSite) => {
    vi.mocked(intake.listCompanies).mockResolvedValue([]);
    vi.mocked(intake.takeFromDailyLimit)
      .mockResolvedValueOnce(1)
      .mockResolvedValue(null);
    vi.stubEnv("APIFY_TOKEN", "uji");
    vi.stubGlobal("fetch", async () =>
      Response.json([
        {
          id: 1,
          title: "React Web Intern",
          companyName,
          applyType: "EXTERNAL",
          applyUrl: `http://${host}:${port}/magang-web`,
          description: work,
        },
      ]),
    );
    await run();
    expect(
      vi.mocked(intake.addFoundJob).mock.calls.map(([job]) => job.company),
    ).toMatchObject([
      {
        name: companyName,
        websiteUrl: `http://${host}:${port}/`,
        isNameInSite,
      },
    ]);
  },
);
