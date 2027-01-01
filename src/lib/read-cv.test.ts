import { expect, test } from "vitest";
import { readCv } from "./read-cv.ts";

const read = (text: string, listed: string[] = []) =>
  readCv(
    text
      .trim()
      .split("\n")
      .map((line) => ({
        text: line.trim().replaceAll(" >> ", "\t"),
        x: line.search(/\S/),
      })),
    listed,
  );

const item = {
  section: "",
  subtitle: "",
  location: "",
  url: "",
  gpa: "",
  startMonth: "",
  endMonth: "",
  isCurrent: false,
  bullets: [],
  writtenPeriod: "",
};

test("membaca semua bagian CV bahasa Indonesia, tanpa nomor HP dan alamat", () => {
  const result = read(
    `
Budi Rekaan
Jl. Melati No. 12, Jakarta Barat 11530 | 0812-3456-7890 | budi@example.com
Calon Frontend Developer
RINGKASAN
Mahasiswa yang senang membuat web.
PENDIDIKAN
Universitas Rekaan >> Sep 2023 – Sekarang
S1 Informatika, IPK 3,60/4,00
PENGALAMAN KERJA
Frontend Developer Intern >> Jan – Jun 2026
PT Contoh, Jl. Sudirman No. 5, Jakarta 10220 (0812 1111 2222, hr@contoh.id)
• Membuat halaman dengan ReactJS dan
   TypeScript sejak Jan 2026
• Melapor ke hr@contoh.id
Asisten Lab 2 >> 1 Februari 2025 s/d 30 Juni 2025
Universitas Rekaan, Jakarta
PROYEK
Aplikasi Kasir >> Mar 2025 – Mei 2025
github.com/contoh/kasir
• Mencatat 1.200.000 transaksi
PENGALAMAN ORGANISASI
Ketua Divisi Web >> Jan 2024 – Des 2024
Himpunan Mahasiswa
• Memimpin 8 orang
BAHASA
Indonesia (Bahasa ibu), Inggris - Menengah
SERTIFIKAT
Dasar Pemrograman Web, Kursus Rekaan >> Agu 2025
KEAHLIAN
Tailwind, RESTful API, Riset Pengguna
HOBI
Bersepeda`,
    ["Riset Pengguna", "Jaringan"],
  );

  expect(result).toEqual({
    skills: expect.arrayContaining([
      "React",
      "TypeScript",
      "Tailwind CSS",
      "REST API",
      "Riset Pengguna",
    ]),
    items: [
      {
        ...item,
        kind: "summary",
        title: "Mahasiswa yang senang membuat web.",
      },
      {
        ...item,
        kind: "education",
        title: "Universitas Rekaan",
        subtitle: "S1 Informatika",
        gpa: "3,60",
        startMonth: "2023-09",
        isCurrent: true,
      },
      {
        ...item,
        kind: "experience",
        title: "Frontend Developer Intern",
        subtitle: "PT Contoh",
        startMonth: "2026-01",
        endMonth: "2026-06",
        bullets: [
          "Membuat halaman dengan ReactJS dan TypeScript sejak Jan 2026",
          "Melapor ke",
        ],
      },
      {
        ...item,
        kind: "experience",
        title: "Asisten Lab 2",
        subtitle: "Universitas Rekaan",
        location: "Jakarta",
        startMonth: "2025-02",
        endMonth: "2025-06",
      },
      {
        ...item,
        kind: "project",
        title: "Aplikasi Kasir",
        url: "github.com/contoh/kasir",
        startMonth: "2025-03",
        endMonth: "2025-05",
        bullets: ["Mencatat 1.200.000 transaksi"],
      },
      {
        ...item,
        kind: "organization",
        title: "Ketua Divisi Web",
        subtitle: "Himpunan Mahasiswa",
        startMonth: "2024-01",
        endMonth: "2024-12",
        bullets: ["Memimpin 8 orang"],
      },
      {
        ...item,
        kind: "language",
        title: "Indonesia",
        subtitle: "Bahasa ibu",
      },
      { ...item, kind: "language", title: "Inggris", subtitle: "Menengah" },
      {
        ...item,
        kind: "custom",
        section: "Sertifikat",
        title: "Dasar Pemrograman Web",
        subtitle: "Kursus Rekaan",
        startMonth: "2025-08",
      },
      { ...item, kind: "custom", section: "Hobi", title: "Bersepeda" },
    ],
    unclear: [{ heading: "", lines: ["Calon Frontend Developer"] }],
  });
});

test("membaca CV bahasa Inggris yang menulis tempatnya dulu", () => {
  const { items, unclear } = read(`
Education
Institut Teknologi Rekaan >> Bandung, Indonesia
Bachelor of Computer Science; GPA: 3.75/4.00 >> Aug 2022 - May 2026
• Coursework: Algorithms
SMA Negeri 1 >> 2019 - 2022
Work Experience
PT Contoh Tbk >> Bandung, Indonesia
Data Analyst Intern >> 06/2025 - Present
• Built dashboards
Bank Rekaan >> Remote
Machine Learning Intern >> Sept. 2024 - Dec '24
• Trained models
Leadership
Secretary >> Jan 2024 - Dec 2024
Student Union
Languages
Indonesian: Native
English (Fluent)
Certifications
• Cloud Basics, Example Academy, Mar 2025
• Web Design
Volunteer Experience
Reading Tutor >> Aug 2023
Rekaan Library
• Taught 20 children`);

  expect(items).toEqual([
    {
      ...item,
      kind: "education",
      title: "Institut Teknologi Rekaan",
      subtitle: "Bachelor of Computer Science",
      location: "Bandung",
      gpa: "3,75",
      startMonth: "2022-08",
      endMonth: "2026-05",
    },
    {
      ...item,
      kind: "education",
      title: "SMA Negeri 1",
      writtenPeriod: "2019 - 2022",
    },
    {
      ...item,
      kind: "experience",
      title: "Data Analyst Intern",
      subtitle: "PT Contoh Tbk",
      location: "Bandung",
      startMonth: "2025-06",
      isCurrent: true,
      bullets: ["Built dashboards"],
    },
    {
      ...item,
      kind: "experience",
      title: "Machine Learning Intern",
      subtitle: "Bank Rekaan",
      startMonth: "2024-09",
      endMonth: "2024-12",
      bullets: ["Trained models"],
    },
    {
      ...item,
      kind: "organization",
      title: "Secretary",
      subtitle: "Student Union",
      startMonth: "2024-01",
      endMonth: "2024-12",
    },
    { ...item, kind: "language", title: "Indonesia", subtitle: "Native" },
    { ...item, kind: "language", title: "Inggris", subtitle: "Fluent" },
    {
      ...item,
      kind: "custom",
      section: "Certifications",
      title: "Cloud Basics",
      subtitle: "Example Academy",
      startMonth: "2025-03",
    },
    { ...item, kind: "custom", section: "Certifications", title: "Web Design" },
    {
      ...item,
      kind: "custom",
      section: "Volunteer Experience",
      title: "Reading Tutor",
      subtitle: "Rekaan Library",
      startMonth: "2023-08",
      bullets: ["Taught 20 children"],
    },
  ]);
  expect(unclear).toEqual([
    {
      heading: "Education, Institut Teknologi Rekaan",
      lines: ["Coursework: Algorithms"],
    },
  ]);
});

test.each([
  "Dusun Karang Tengah, Wonosari, Gunungkidul | HP/WA 0896-4444-1212",
  "Karang Tengah 4, Wonosari\n0896-4444-1212",
  "Alamat: Karang Tengah 4, Wonosari",
  "Informasi Pribadi\nLahir di Bogor, 12 Mei 2003\nPerum Griya Asri Blok C2, Cibinong",
  "Personal Details\nDate of Birth: 12 May 2003\nAddress: Griya Permata Blok D-12, Sleman",
  "Tempat, Tanggal Lahir: Bogor, 12-05-2003\nKarang Tengah 4, Wonosari",
  "Bogor, 12 Mei 2003\nKarang Tengah 4, Wonosari",
])("data pribadi setelah pengalaman tidak ikut diisi: %s", (personal) => {
  for (const job of [
    "IT Support Magang, Dinas Rekaan Kota, 01/01/2025 - 31/03/2025",
    "IT Support Magang >> Jan - Mar 2025\nDinas Rekaan Kota",
    "Dinas Rekaan Kota\nIT Support Magang >> Jan - Mar 2025",
  ]) {
    const { items, unclear } = read(`Pengalaman\n${job}\n${personal}`);
    expect(items).toEqual([
      {
        ...item,
        kind: "experience",
        title: "IT Support Magang",
        subtitle: "Dinas Rekaan Kota",
        startMonth: "2025-01",
        endMonth: "2025-03",
      },
    ]);
    expect(JSON.stringify(unclear)).not.toContain("4444");
  }
});

test.each(
  ["-", "‐", "‑", "‒", "–", "—", "−", "/", ".", " ", " – ", " / ", "•", ""].map(
    (separator) => ["0896", "4444", "1212"].join(separator),
  ),
)("nomor HP %s tidak ikut dibaca", (phone) => {
  const result = read(`
Pendidikan
Universitas Rekaan Telp ${phone}
S1 Informatika >> 2021 – 2025
Pengalaman
Tutor Privat (${phone}) >> 01/01/2025 – 31/03/2025
PT Rekaan, Telp. ${phone}
• Mengajar 12 siswa, hubungi ${phone}
Asisten Dosen >> 01/2024 – 03/2024
HP/WA ${phone}
Teknisi >> Jan – Mar 2023
Taman Rekaan Indah C-4, Bekasi
${phone}
Sertifikat
• Kursus Web, ${phone}
Hobi
Bersepeda ${phone}`);

  expect(JSON.stringify(result)).not.toMatch(/0896|4444|1212/);
  expect(JSON.stringify(result.items)).not.toContain("Taman");
  expect(result.items).toMatchObject([
    { title: "Universitas Rekaan" },
    {
      title: "Tutor Privat",
      subtitle: "PT Rekaan",
      startMonth: "2025-01",
      endMonth: "2025-03",
    },
    { title: "Asisten Dosen", startMonth: "2024-01", endMonth: "2024-03" },
    { title: "Teknisi", startMonth: "2023-01", endMonth: "2023-03" },
    { title: "Kursus Web" },
  ]);
  expect(result.items[1].bullets[0]).toMatch(/^Mengajar 12 siswa/);
});

test("bulan yang tidak tertulis dibiarkan kosong, tahunnya disebutkan", () => {
  const { items } = read(`
P E N D I D I K A N
S1 Sistem Informasi, Universitas Contoh (2022 - 2026)
P E N G A L A M A N
QA Intern | PT Uji Rekaan | 2025`);

  expect(items).toEqual([
    {
      ...item,
      kind: "education",
      title: "Universitas Contoh",
      subtitle: "S1 Sistem Informasi",
      writtenPeriod: "2022 - 2026",
    },
    {
      ...item,
      kind: "experience",
      title: "QA Intern",
      subtitle: "PT Uji Rekaan",
      writtenPeriod: "2025",
    },
  ]);
});

test("kota yang tidak dikenal dan tanda hubung yang hilang tidak mengacaukan pengalaman", () => {
  expect(
    read(`
Campus Involvement
Himpunan Rekaan >> Seoul, Korea
Web Developer >> Sep. 2023 Mar. 2024
• Membuat situs`).items,
  ).toEqual([
    {
      ...item,
      kind: "organization",
      title: "Web Developer",
      subtitle: "Himpunan Rekaan",
      startMonth: "2023-09",
      endMonth: "2024-03",
      bullets: ["Membuat situs"],
    },
  ]);
});

test("isi setelah data pribadi di tengah pengalaman tetap ditampilkan", () => {
  const { unclear } = read(`
Pengalaman
Tutor >> Jan 2025 - Mar 2025
PT Rekaan
D A T A P R I B A D I
Karang Tengah 4, Wonosari
Teknisi >> Jan 2024 - Mar 2024`);

  expect(unclear).toEqual([
    { heading: "", lines: ["Teknisi Jan 2024 - Mar 2024"] },
  ]);
});

test("ringkasan kedua ditampilkan sebagai teks yang tidak jelas", () => {
  const { items, unclear } = read(`
Profile
Mahasiswa tingkat akhir.
Objective
Mencari magang web.`);

  expect(items.map(({ title }) => title)).toEqual(["Mahasiswa tingkat akhir."]);
  expect(unclear).toEqual([
    { heading: "Objective", lines: ["Mencari magang web."] },
  ]);
});

test("kata biasa tidak dianggap keahlian, dan teksnya tidak hilang", () => {
  const text = "I excel. Let it go, express your node of unity.";
  expect(read(`Budi\n${text}`)).toEqual({
    skills: [],
    items: [],
    unclear: [{ heading: "", lines: [text] }],
  });
  expect(read("Skills\nGolang, Excel, C++, Node").skills).toEqual([
    "Go",
    "Excel",
    "C++",
    "Node.js",
  ]);
});

test("alamat tanpa kata “alamat” tidak menjadi poin, nama tempat, atau keahlian", () => {
  const { skills, items, unclear } = read(`
Pengalaman Kerja
Kasir >> Jan 2025 - Mar 2025
PT Contoh Rekaan
• Melayani 40 pembeli
Karang Tengah 14, Wonosari, Gunungkidul
Telp. rumah 765-4321
Teknisi >> Jan 2024 - Mar 2024
PT Rekaan Jaya
• Merakit komputer
Permata Indah D-12
Keahlian
Canva, Melukis
Permata Indah D-12
Sukabumi, 2 Desember 2026
Budi Rekaan`);

  expect(items.map(({ title, bullets }) => [title, bullets])).toEqual([
    ["Kasir", ["Melayani 40 pembeli"]],
    ["Teknisi", ["Merakit komputer"]],
  ]);
  expect(skills).toEqual(["Canva", "Melukis"]);
  expect(JSON.stringify(unclear)).not.toContain("765");
  expect(unclear).toEqual([
    {
      heading: "Pengalaman Kerja, Kasir",
      lines: ["Karang Tengah 14, Wonosari, Gunungkidul"],
    },
    { heading: "Pengalaman Kerja, Teknisi", lines: ["Permata Indah D-12"] },
    {
      heading: "Keahlian",
      lines: [
        "Permata Indah D-12",
        "Sukabumi",
        "2 Desember 2026",
        "Budi Rekaan",
      ],
    },
  ]);
});

test("alamat di bawah ringkasan dan daftar keahlian ditampilkan, tidak disimpan", () => {
  const { skills, items, unclear } = read(`
Ringkasan
Mahasiswa yang suka membuat web.
Dk. Ngemplak, Sleman
Keahlian
Figma, Python, S3
Pasar Minggu, Jakarta Selatan`);

  expect(skills).toEqual(["Figma", "Python", "S3"]);
  expect(items.map(({ title }) => title)).toEqual([
    "Mahasiswa yang suka membuat web.",
  ]);
  expect(unclear).toEqual([
    { heading: "Ringkasan", lines: ["Dk. Ngemplak, Sleman"] },
    { heading: "Keahlian", lines: ["Pasar Minggu", "Jakarta Selatan"] },
  ]);
});

test.each([
  ["Indonesia >> 0812-3456-7890", ["Indonesia", ""], []],
  ["budi@example.com >> Inggris: Aktif", ["Inggris", "Aktif"], []],
  ["Indonesian >> Jl. Melati No. 12, Sleman", ["Indonesia", ""], []],
  ["Inggris (Menengah) | 0812-3456-7890", ["Inggris", "Menengah"], []],
  ["Bahasa Inggris: Aktif (HP 0812-3456-7890)", ["Inggris", "Aktif"], []],
  ["Bahasa: Inggris (HP 0812-3456-7890)", ["Inggris", ""], []],
  ["English – Fluent (IELTS 7.0)", ["Inggris", "Fluent (IELTS 7.0)"], []],
  [
    "Indonesia (Bahasa ibu) Rekaanwangi 03/07 Tasikmalaya",
    ["Indonesia", "Bahasa ibu"],
    ["Rekaanwangi 03/07 Tasikmalaya"],
  ],
  [
    "Inggris (Pasif) >> Denpasar, Bali",
    ["Inggris", "Pasif"],
    ["Denpasar", "Bali"],
  ],
])(
  "kontak yang sebaris dengan bahasa tidak ikut: %s",
  (line, language, left) => {
    for (const heading of ["Bahasa", "Keahlian dan Bahasa"]) {
      const { skills, items, unclear } = read(`${heading}\n${line}`);
      expect(skills).toEqual([]);
      expect(items.map(({ title, subtitle }) => [title, subtitle])).toEqual([
        language,
      ]);
      expect(unclear.flatMap(({ lines }) => lines)).toEqual(left);
    }
  },
);

test("tempat kerja yang tidak tertulis tidak diambil dari pekerjaan sebelumnya", () => {
  const { items } = read(`
Work Experience
Hardware Intern >> Jan 2025 - Mar 2025
PT Sample Elektronika, East Java
• Tested boards
Freelance Arduino Tutor >> Jan 2024 - Mar 2024
• Taught 12 students`);

  expect(items.map(({ title, subtitle }) => [title, subtitle])).toEqual([
    ["Hardware Intern", "PT Sample Elektronika"],
    ["Freelance Arduino Tutor", ""],
  ]);
});

test("judul berhuruf renggang dan nama provinsi tidak menjadi keahlian", () => {
  expect(
    read(`
P R O J E C T S
Kost Finder >> Jan 2025 - Mar 2025
• Listed 40 rooms in East Java`).skills,
  ).toEqual([]);
});

test("baris yang terpotong tanda hubung disambung, dan isinya tidak hilang", () => {
  expect(
    read(`
Penghargaan
Juara Harapan 1 Lomba Aplikasi, Universitas Rekaan, Novem-
ber 2025`).items,
  ).toEqual([
    {
      ...item,
      kind: "custom",
      section: "Penghargaan",
      title: "Juara Harapan 1 Lomba Aplikasi",
      subtitle: "Universitas Rekaan",
      startMonth: "2025-11",
    },
  ]);
});

test("satu bulan tidak disalin ke bulan selesai, dan proyek tanpa tanggal tetap terpisah", () => {
  const { items, unclear } = read(`
PROYEK
Aplikasi Kasir | Agu 2025
• Mencatat penjualan
Peta Kampus
• Menunjukkan ruang kelas
Bot Jadwal | Jan 2026 - Present
• Mengirim pengingat
Situs Himpunan | 2022 - sekarang
• Memindahkan situs lama`);

  expect(items).toMatchObject([
    { title: "Aplikasi Kasir", startMonth: "2025-08", endMonth: "" },
    { title: "Peta Kampus", startMonth: "", endMonth: "", isCurrent: false },
    { title: "Bot Jadwal", startMonth: "2026-01", isCurrent: true },
    { startMonth: "", isCurrent: true, writtenPeriod: "2022 - sekarang" },
  ]);
  expect(unclear).toEqual([]);
});

test("nama lain dari keahlian yang sama digabung", () => {
  expect(
    read(`
KEAHLIAN
Vue 3, Vue.js, Microsoft Azure, Azure, Python 3.11, Microsoft Office, Web3`)
      .skills,
  ).toEqual(["Vue.js", "Azure", "Python", "Microsoft Office", "Web3"]);
});

test.each([
  ["Git, Bahasa Indonesia", [["Indonesia", ""]]],
  ["Git, Bahasa Inggris (Menengah)", [["Inggris", "Menengah"]]],
  ["Git\nFluent English", [["Inggris", "Fluent"]]],
  ["Git\nEnglish: Intermediate", [["Inggris", "Intermediate"]]],
  ["Git, Bahasa Indonesia\nBAHASA\nIndonesia: Aktif", [["Indonesia", "Aktif"]]],
])("“%s” di Keahlian masuk ke Bahasa", (text, languages) => {
  const { skills, items } = read(`KEAHLIAN\n${text}`);
  expect(skills).toEqual(["Git"]);
  expect(items.map(({ title, subtitle }) => [title, subtitle])).toEqual(
    languages,
  );
});

test("“Sastra Inggris” dan “Bandung, Indonesia” bukan bahasa", () => {
  const { skills, items } = read(`
KEAHLIAN
Git, Sastra Inggris
Bandung, Indonesia`);
  expect(skills).toEqual(["Git", "Sastra Inggris"]);
  expect(items).toEqual([]);
});

test("judul yang tidak dikenal menjadi bagian baru, kecuali alamat dan nama proyek", () => {
  const { items, unclear } = readCv(
    `
# Pendidikan
Universitas Rekaan >> 2023 - 2026
# Proyek
# Aplikasi Kasir
• Mencatat penjualan
# Peta Kampus
• Menunjukkan ruang kelas
# Bahasa
Indonesia (Aktif)
# Keahlian
Git
# Penelitian
Curah Hujan Kampus >> Mei 2025
# Alamat Rumah
Karang Tengah, Wonosari`
      .trim()
      .split("\n")
      .map((line) => ({
        text: line.replace("# ", "").replace(" >> ", "\t"),
        x: 0,
        style: line.startsWith("# ") ? "tebal" : "biasa",
      })),
    [],
  );

  expect(items.map(({ section, title }) => [section, title])).toEqual([
    ["", "Universitas Rekaan"],
    ["", "Indonesia"],
    ["Penelitian", "Curah Hujan Kampus"],
  ]);
  expect(unclear).toEqual([
    { heading: "Aplikasi Kasir", lines: ["Mencatat penjualan"] },
    { heading: "Peta Kampus", lines: ["Menunjukkan ruang kelas"] },
    { heading: "Alamat Rumah", lines: ["Karang Tengah, Wonosari"] },
  ]);
});

test.each([
  "Data Keluarga",
  "Susunan Keluarga Inti",
  "D A T A K E L U A R G A",
  "Orang Tua",
  "Parents",
  "Family Background",
  "Kontak Darurat",
  "Emergency Contact",
  "Contact Information",
  "Rekomendasi",
  "Recommendations",
  "Testimonials",
  "Identitas",
  "Status",
])("isi bagian %s ditampilkan, tidak disimpan", (title) => {
  const lines = `
# Pendidikan
Universitas Rekaan >> 2023 - 2026
# Bahasa
Indonesia (Aktif)
# Keahlian
Git
# Penelitian
Curah Hujan Kampus >> Mei 2025
# ${title}
Ani Rekaan, Guru`
    .trim()
    .split("\n")
    .map((line) => ({
      text: line.replace("# ", "").replace(" >> ", "\t"),
      x: 0,
      style: line.startsWith("# ") ? "tebal" : "biasa",
    }));
  const { items, unclear } = readCv(lines, []);

  expect(items.map(({ section, title }) => [section, title])).toEqual([
    ["", "Universitas Rekaan"],
    ["", "Indonesia"],
    ["Penelitian", "Curah Hujan Kampus"],
  ]);
  expect(unclear).toEqual([{ heading: title, lines: ["Ani Rekaan, Guru"] }]);
});

test("keluarga di bawah hobi tidak ikut disimpan, walaupun judulnya tidak bergaya", () => {
  const { items, unclear } = read(`
Hobi
Membaca
Data Keluarga
Ayah: Budi Rekaan`);

  expect(items.map(({ title }) => title)).toEqual(["Membaca"]);
  expect(unclear).toEqual([
    { heading: "Data Keluarga", lines: ["Ayah: Budi Rekaan"] },
  ]);
});
