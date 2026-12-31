import { expect, test } from "vitest";
import {
  forbidsBots,
  internshipLinks,
  readPage,
  stillLists,
} from "./read-page.ts";

const url = "https://lumbung.example/karier";
const filler = "Kami membuat aplikasi kasir untuk koperasi. ".repeat(8);
const page = (body: string, head = "") =>
  readPage({
    url,
    html: `<html><head>${head}</head><body>${body}<p>${filler}</p></body></html>`,
  });
const jobData = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", ...data })}</script>`;

test("data JobPosting dipakai, dan hanya yang magang", () => {
  const { postings } = page(
    jobData({
      title: "Backend Intern",
      description: "&lt;ul&gt;&lt;li&gt;Membuat API&lt;/li&gt;&lt;/ul&gt;",
      validThrough: "2027-01-31T23:59:00+07:00",
      jobLocation: { address: { addressLocality: "Bandung" } },
      baseSalary: {
        currency: "IDR",
        value: { value: 2_500_000, unitText: "MONTH" },
      },
      url: "/karier/backend?utm_source=google",
    }) + jobData({ title: "Senior Accountant" }),
  );
  expect(postings).toHaveLength(1);
  expect(postings[0]).toMatchObject({
    url: "https://lumbung.example/karier/backend",
    title: "Backend Intern",
    text: "- Membuat API",
    facts: {
      city: "Bandung",
      closesAt: "2027-01-31",
      payMin: 2_500_000,
      payMax: 2_500_000,
      payPeriod: "month",
    },
  });
});

test.each([
  ["<h1>Web Intern</h1><ul><li>On-site • Bandung</li></ul>", "wfo"],
  ["<h1>Web Intern</h1><p>Remote team of five</p>", undefined],
  ["<h1>Web Intern</h1><ul><li>On-site</li><li>Remote</li></ul>", undefined],
  ["<h1>Web Intern</h1>", undefined],
])("mode kerja di bawah judul melengkapi data JobPosting: %s", (top, mode) => {
  const { postings } = page(
    jobData({ title: "Web Intern", description: "Membuat API" }) + top,
  );
  expect(postings[0].facts.workMode).toBe(mode);
});

test("lowongan di luar Indonesia ditandai, kecuali yang jarak jauh", () => {
  const place = { jobLocation: { address: { addressCountry: "SG" } } };
  const isAbroad = (data: object) =>
    page(jobData({ title: "Web Intern", ...place, ...data })).postings[0]
      .isAbroad;
  expect(isAbroad({})).toBe(true);
  expect(isAbroad({ jobLocationType: "TELECOMMUTE" })).toBe(false);
});

test("data JobPosting yang rusak tidak menggagalkan halamannya", () => {
  const broken = page('<script type="application/ld+json">{rusak</script>');
  expect(broken.postings).toEqual([]);
  expect(broken.isReadable).toBe(true);
});

test("tautan magang ditemukan dari teks atau alamatnya", () => {
  const links = internshipLinks(
    page(
      '<a href="/karier/web">Magang Web</a><a href="/job/qa-intern">Details</a><a href="/karier/cto">CTO</a><a href="/brosur-magang.pdf">Magang</a>',
    ),
  );
  expect(links.map((link) => new URL(link.url).pathname)).toEqual([
    "/karier/web",
    "/job/qa-intern",
  ]);
});

test("halaman tanpa data JobPosting dibaca sebagai teks", () => {
  const posting = page(
    "<nav>Menu</nav><h1>QA Intern – Arabic</h1><h2>Syarat</h2><ul><li><p>Teliti</p></li></ul>",
  ).asSinglePosting();
  expect(posting?.title).toBe("QA Intern – Arabic");
  expect(posting?.text).toMatch(/^Syarat\n- Teliti\n/);
});

test("lowongan lain di bawahnya tidak ikut", () => {
  const work = "Membuat dan menguji API untuk aplikasi kasir koperasi. ".repeat(
    8,
  );
  const posting = page(
    `<h1>Web Intern</h1><p>${work}</p><h2>Karier Lainnya</h2><p>Finance Intern</p>`,
  ).asSinglePosting();
  expect(posting?.text).toBe(work.trim());
});

test("berita dan halaman umum bukan lowongan", () => {
  expect(page("<h1>Program Magang</h1>").asSinglePosting()).toBeNull();
  const news = page(
    "<h1>Magang Programmer Dibuka</h1>",
    '<script type="application/ld+json">{"@type":"NewsArticle"}</script>',
  );
  expect(news.asSinglePosting()).toBeNull();
  const archive = page(
    "<h1>Tag: Magang Product Specialist</h1>",
    "<title>Magang Product Specialist – Lumbung</title>",
  );
  expect(archive.asSinglePosting()).toBeNull();
});

test("ribuan baris kosong tidak membuat worker macet", () => {
  const start = performance.now();
  page(`<h1>Web Intern</h1>${"<br>".repeat(100_000)}`).asSinglePosting();
  expect(performance.now() - start).toBeLessThan(3_000);
});

test("halaman yang butuh JavaScript dianggap tidak terbaca", () => {
  const empty = readPage({ url, html: '<div id="root"></div>' });
  expect(empty.isReadable).toBe(false);
});

test("lowongan yang hilang atau ditutup dikenali", () => {
  expect(stillLists(page("<h1>Web Intern</h1>"), "Web Intern")).toBe(true);
  expect(stillLists(page("<h1>Karier</h1>"), "Web Intern")).toBe(false);
  const closed = page("<h1>Web Intern</h1>Lowongan ini sudah ditutup");
  expect(stillLists(closed, "Web Intern")).toBe(false);
});

test.each([
  ["Dilarang melakukan scraping pada situs ini", true],
  ["You may not use any robot or spider", true],
  ["Akun hanya boleh dipakai satu orang", false],
  ["Chatbot kami menjawab setiap hari", false],
])("larangan bot di syarat situs: %s", (text, isForbidden) => {
  expect(forbidsBots(text)).toBe(isForbidden);
});

test("logo yang sama dengan foto situsnya dilewati", () => {
  const organization = (data: object) =>
    `<script type="application/ld+json">${JSON.stringify({ "@type": "Organization", ...data })}</script>`;
  const icon = '<link rel="apple-touch-icon" href="/ikon.png">';
  const logosOf = (data: object) => page("", icon + organization(data)).logos;
  expect(logosOf({ logo: "/tim.jpg", image: "/tim.jpg" })).toEqual([
    "https://lumbung.example/ikon.png",
  ]);
  expect(logosOf({ logo: { url: "/logo.png" }, image: "/tim.jpg" })).toEqual([
    "https://lumbung.example/logo.png",
    "https://lumbung.example/ikon.png",
  ]);
});

test.each([
  [
    '<time itemprop="datePosted" datetime="2024-05-27">lama</time>',
    "2024-05-27",
  ],
  ['<span itemprop="datePosted">3 hari lalu</span>', "2025-01-10"],
])("tanggal tayang dari penanda di halaman: %s", (tag, publishedOn) => {
  const posting = page(
    `<h1>React Web Intern</h1>${tag}<div itemprop="hiringOrganization"><span itemprop="name">PT Uji</span></div>`,
    '<meta property="article:published_time" content="2025-01-10">',
  ).asSinglePosting();
  expect(posting).toMatchObject({ publishedOn, companyName: "PT Uji" });
});

test("halaman yang tagnya bertumpuk ribuan lapis ditolak", () => {
  for (const tag of ["<div></b>", "<div/>", "<ul><li>", "<a href=/x><div>"]) {
    expect(() => page(tag.repeat(10_000)), tag).toThrow("tidak wajar");
  }
  for (const part of [
    "<div><br><p>isi</div>",
    '<svg><path d="M1 1"/><path d="M1 1"/></svg>',
    "<a href=/x>x",
    "<ul><li>satu<li>dua</ul>",
  ]) {
    expect(() => page(part.repeat(10_000)), part).not.toThrow();
  }
  expect(() => page(`<svg>${"<path/>".repeat(6_000)}</svg>`)).not.toThrow();
});
