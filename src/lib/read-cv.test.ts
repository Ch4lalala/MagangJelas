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

test("membaca CV bahasa Indonesia, tanpa nomor HP dan alamat", () => {
  const result = read(
    `
Budi Rekaan
Jl. Melati No. 12, Jakarta Barat 11530 | 0812-3456-7890 | budi@example.com
PENDIDIKAN
Universitas Rekaan >> Sep 2023 – Sekarang
S1 Informatika, IPK 3,60/4,00
PENGALAMAN KERJA
Frontend Developer Intern >> Jan – Jun 2026
PT Contoh, Jl. Sudirman No. 5, Jakarta 10220 (0812 1111 2222, hr@contoh.id)
• Membuat halaman dengan ReactJS dan
   TypeScript sejak Jan 2026
Asisten Lab 2 >> 1 Februari 2025 s/d 30 Juni 2025
Universitas Rekaan, Jakarta
PENGALAMAN ORGANISASI
Ketua Divisi Web >> Jan 2024 – Des 2024
Himpunan Mahasiswa
KEAHLIAN
Tailwind, RESTful API, Riset Pengguna`,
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
    education: {
      title: "Universitas Rekaan",
      subtitle: "S1 Informatika",
      startMonth: "2023-09",
      endMonth: "",
      isCurrent: true,
    },
    experiences: [
      {
        title: "Frontend Developer Intern",
        subtitle: "PT Contoh",
        startMonth: "2026-01",
        endMonth: "2026-06",
        isCurrent: false,
      },
      {
        title: "Asisten Lab 2",
        subtitle: "Universitas Rekaan",
        startMonth: "2025-02",
        endMonth: "2025-06",
        isCurrent: false,
      },
    ],
  });
  expect(result.skills).toHaveLength(5);
});

test("membaca CV bahasa Inggris yang menulis tempatnya dulu", () => {
  const { education, experiences } = read(`
Education
Institut Teknologi Rekaan >> Bandung, Indonesia
Bachelor of Computer Science; GPA: 3.75/4.00 >> Aug 2022 - May 2026
SMA Negeri 1 >> 2019 - 2022
Work Experience
PT Contoh Tbk >> Bandung, Indonesia
Data Analyst Intern >> 06/2025 - Present
• Built dashboards
Bank Rekaan >> Remote
Machine Learning Intern >> Sept. 2024 - Dec '24
• Trained models`);

  expect(education).toMatchObject({
    title: "Institut Teknologi Rekaan",
    subtitle: "Bachelor of Computer Science",
    startMonth: "2022-08",
    endMonth: "2026-05",
  });
  expect(experiences).toEqual([
    {
      title: "Data Analyst Intern",
      subtitle: "PT Contoh Tbk",
      startMonth: "2025-06",
      endMonth: "",
      isCurrent: true,
    },
    {
      title: "Machine Learning Intern",
      subtitle: "Bank Rekaan",
      startMonth: "2024-09",
      endMonth: "2024-12",
      isCurrent: false,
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
])("data pribadi setelah pengalaman tidak ikut dibaca: %s", (personal) => {
  for (const job of [
    "IT Support Magang, Dinas Rekaan Kota, 01/01/2025 - 31/03/2025",
    "IT Support Magang >> Jan - Mar 2025\nDinas Rekaan Kota",
    "Dinas Rekaan Kota\nIT Support Magang >> Jan - Mar 2025",
  ]) {
    expect(read(`Pengalaman\n${job}\n${personal}`).experiences).toEqual([
      {
        title: "IT Support Magang",
        subtitle: "Dinas Rekaan Kota",
        startMonth: "2025-01",
        endMonth: "2025-03",
        isCurrent: false,
      },
    ]);
  }
});

test.each(
  ["-", "‐", "‑", "‒", "–", "—", "−", "/", ".", " ", " – ", " / ", "•", ""].map(
    (separator) => ["0896", "4444", "1212"].join(separator),
  ),
)("nomor HP %s tidak ikut dibaca", (phone) => {
  const { education, experiences } = read(`
Pendidikan
Universitas Rekaan Telp ${phone}
S1 Informatika >> 2021 – 2025
Pengalaman
Tutor Privat (${phone}) >> 01/01/2025 – 31/03/2025
PT Rekaan, Telp. ${phone}
Asisten Dosen >> 01/2024 – 03/2024
HP/WA ${phone}
Teknisi >> Jan – Mar 2023
Taman Rekaan Indah C-4, Bekasi
${phone}`);

  expect(JSON.stringify({ education, experiences })).not.toMatch(
    /0896|4444|1212|Taman/,
  );
  expect(education?.title).toMatch(/^Universitas Rekaan/);
  expect(experiences).toMatchObject([
    { title: "Tutor Privat", startMonth: "2025-01", endMonth: "2025-03" },
    { title: "Asisten Dosen", startMonth: "2024-01", endMonth: "2024-03" },
    { title: "Teknisi", startMonth: "2023-01", endMonth: "2023-03" },
  ]);
  expect(experiences[0].subtitle).toMatch(/^PT Rekaan/);
});

test("bulan yang tidak tertulis dibiarkan kosong", () => {
  const { education, experiences } = read(`
P E N D I D I K A N
S1 Sistem Informasi, Universitas Contoh (2022 - 2026)
P E N G A L A M A N
QA Intern | PT Uji Rekaan | 2025`);

  expect(education).toEqual({
    title: "Universitas Contoh",
    subtitle: "S1 Sistem Informasi",
    startMonth: "",
    endMonth: "",
    isCurrent: false,
  });
  expect(experiences).toEqual([
    {
      title: "QA Intern",
      subtitle: "PT Uji Rekaan",
      startMonth: "",
      endMonth: "",
      isCurrent: false,
    },
  ]);
});

test("kata biasa tidak dianggap keahlian", () => {
  expect(read("I excel. Let it go, express your node of unity.")).toEqual({
    skills: [],
    education: undefined,
    experiences: [],
  });
  expect(read("Golang, Excel, C++, Node").skills).toEqual([
    "Go",
    "C++",
    "Excel",
    "Node.js",
  ]);
});
