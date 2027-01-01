# Stack

Next.js, TypeScript, PostgreSQL, Resend, LaTeX, dan VPS SumoPod sudah diputuskan pemilik. Sisanya usulan yang boleh diganti, asal ditanyakan dulu.

## Pilihan

| Kebutuhan | Dipakai | Alasan |
| --- | --- | --- |
| Web | Next.js 16 (App Router), React 19 | Daftar dan detail dirender di server supaya terbaca Google |
| Backend | Next.js juga, ditambah satu proses `worker` | Tidak ada server backend terpisah |
| Bahasa | TypeScript, mode strict | Diputuskan pemilik |
| Database | PostgreSQL | Sekaligus dipakai untuk pencarian dan antrean pekerjaan |
| Akses database | Drizzle ORM + `pg` | Dekat dengan SQL dan ringan |
| Migrasi database | drizzle-kit | Satu paket dengan Drizzle |
| Tampilan | Tailwind CSS 4 | Tokennya sudah siap di `design/tokens.css` |
| Ikon | `@tabler/icons-react` | Sama dengan ikon di Figma |
| Login | Better Auth, plugin magic link dan Google | Tanpa kata sandi, datanya di database sendiri |
| Membaca dan menerjemahkan lowongan | `claude-haiku-5-5` lewat SumoPod AI | Pemilik sudah punya saldonya. Sekitar US$2,2 per bulan untuk 100 temuan LinkedIn dan 30 halaman resmi per hari |
| Validasi | Zod | Satu aturan untuk formulir dan server |
| Pekerjaan berkala | pg-boss | Memakai PostgreSQL, jadi tidak perlu Redis |
| Email | Resend | Diputuskan pemilik |
| Geser kartu | `@dnd-kit/core` | Tahap 3 dan 5. Bisa dipakai dengan keyboard |
| Cari perusahaan baru | Brave Search API | Gratis sekitar 1.000 pencarian per bulan. Google Custom Search tutup 1 Januari 2027 |
| Lowongan dari LinkedIn | Apify, `valig/linkedin-jobs-scraper` | Sudah diuji pemilik. 100 hasil per hari sekitar US$1,2 per bulan, masuk jatah gratis US$5 |
| Ubah logo ke WebP | sharp | Sudah ikut terpasang bersama Next.js |
| Baca halaman karier | cheerio dan robots-parser | HTML biasa, tanpa browser di server karena RAM terbatas |
| Baca PDF | unpdf | Tahap 4. Berjalan di browser pengguna, jadi file CV tidak pernah dikirim ke server |
| Buat PDF | TeX Live di container terpisah | Tahap 5, ditunda |
| Hitung pemakaian web | PostHog Cloud EU, `posthog-js` | Diputuskan pemilik. Tanpa cookie, dan skripnya ikut dalam kode kita |
| Lint dan format | Biome | Satu alat |
| Tes | Vitest dan Playwright | Logika dan browser sungguhan |

Pasang pustaka saat tahapnya tiba, bukan semuanya di awal.

## Versi

Dicek pada 27 Desember 2026. Next.js 16.5.3, TypeScript 7.1.2, dan Tailwind 4 dengan `tokens.css` sudah dicoba bersama dan bisa di-build.

| Paket | Versi |
| --- | --- |
| Node.js | 22.12 atau lebih baru (syarat pg-boss) |
| next | 16.5.3 |
| react | 19.3.1 |
| typescript | 7.1.2 |
| tailwindcss | 4.3.5 |
| drizzle-orm / drizzle-kit | 0.45.4 / 0.31.11 |
| pg | 8.23.1 |
| better-auth | 1.7.32 |
| zod | 4.6.7 |
| pg-boss | 12.43.0 |
| resend | 6.51.2 |
| @tabler/icons-react | 3.62.0 |
| @dnd-kit/core | 6.3.1 |
| cheerio / robots-parser | 1.2.0 / 3.1.2 |
| sharp | 0.35.6 |
| unpdf | 3.1.0 |
| posthog-js | 1.469.0 |
| @biomejs/biome | 2.6.12 |
| vitest | 5.1.2 |
| @playwright/test | 1.66.1 |

Kunci versinya lewat `package-lock.json`.

## Sengaja tidak dipakai

| Yang dihindari | Gantinya |
| --- | --- |
| Redis | pg-boss dan tabel PostgreSQL |
| Mesin pencari terpisah | Pencarian teks PostgreSQL dan `pg_trgm` |
| Pustaka komponen UI | Elemen HTML dan komponen sendiri. `<dialog>` untuk panel dan kotak dialog |
| Pustaka state | URL, Server Component, dan state React |
| Pustaka formulir | `<form>`, Server Action, dan Zod |
| Pustaka grafik | SVG biasa untuk kotak aktivitas dan diagram alur |
| SDK AI | `fetch` biasa ke API SumoPod |

## Struktur folder

```
src/
  app/(web)/        halaman untuk pengguna
  app/(info)/       aturan lowongan dan privasi
  app/masuk/        halaman masuk, tanpa menu kiri
  app/admin/        halaman admin
  app/api/          login dan unduhan
  app/logo/         logo perusahaan dari database
  components/       komponen yang dipakai di lebih dari satu halaman
  db/               skema dan koneksi
  lib/              logika tanpa tampilan
  worker/           pekerjaan berkala
  proxy.ts          kode 410
deploy/             susunan container, Caddy, halaman 503, dan cadangan untuk VPS
drizzle/            migrasi
e2e/                tes Playwright
templates/latex/    template CV dan cover letter
```

Komponen yang hanya dipakai satu halaman diletakkan di samping halamannya. Buat folder baru saat ada isinya.

## Catatan teknis

**Next.js 16.** `middleware.ts` sekarang bernama `proxy.ts`. Dokumen yang sesuai versinya ada di `node_modules/next/dist/docs/`. Proxy tidak boleh menjadi satu-satunya pemeriksaan akses. Periksa sesi di setiap halaman, Server Action, dan route handler.

**Kode 410.** App Router tidak punya fungsi bawaan untuk 410. Yang sudah dicoba dan berhasil di 16.5.3: `NextResponse.rewrite(url, { status: 410 })` di `proxy.ts`, dengan `url` halaman lowongan tutup. Pengguna yang pernah melamar tidak dialihkan dan tetap melihat detailnya.

**Bahasa.** Web hanya berbahasa Indonesia, dengan `<html lang="id">`. Jangan memasang pustaka terjemahan, alamat `/en`, atau pilihan bahasa. Teks asli lowongan berbahasa Inggris diberi `lang="en"`. Judul bagian dan tanggal dalam dua bahasa hanya ada untuk CV dan cover letter.

**Login.** Magic link bawaan Better Auth berlaku 5 menit, jadi atur `expiresIn` ke 900 detik. Simpan tokennya dalam bentuk hash. Batas percobaan disimpan di database, supaya tidak hilang saat aplikasi dimulai ulang. Akun dibuat otomatis saat pertama kali masuk, dan hanya `ADMIN_EMAIL` yang menjadi admin. Token dari Google tidak disimpan.

**Pengambilan lowongan.** Pakai nama bot yang jujur dan berisi alamat web kita, jeda beberapa detik di antara permintaan ke situs yang sama, dan patuhi `robots.txt`. Jangan memakai proxy, menyamar sebagai browser, atau menembus halaman yang diblokir. Halaman yang baru muncul setelah JavaScript berjalan dianggap tidak terbaca.

**LinkedIn lewat Apify.** Satu panggilan per hari, dengan token di header `Authorization: Bearer`:

```
POST https://api.apify.com/v2/actors/valig~linkedin-jobs-scraper/run-sync-get-dataset-items
     ?fields=id,title,companyName,url,postedDate,location,contractType,salary,applyType,applyUrl,description&maxItems=100

{
  "keywords": "software engineer intern",
  "location": "Indonesia",
  "datePosted": "r604800",
  "limit": 100,
  "titleInclude": ["intern", "internship", "magang"],
  "titleExclude": ["internal", "international", "unpaid"]
}
```

- Parameter `fields` membuat nama perekrut tidak pernah sampai ke server kita. Jangan menambah `recruiterName` atau `recruiterUrl`.
- `description` hanya dipakai di memori untuk dibaca AI, lalu dibuang. Jangan menyimpannya di database, antrean pekerjaan, atau log. Kutipan bayaran di `evidence` paling panjang 200 karakter.
- `salary` berisi bayaran yang tertulis di LinkedIn, misalnya `IDR 2,000,000.00/mo - IDR 4,000,000.00/mo`, dan kosong kalau tidak ditulis. Kolom ini dipakai lebih dulu daripada hasil bacaan AI. Kalau lowongannya ketemu di situs resmi, angka di situs itu yang dipakai, dan bayaran dari LinkedIn hanya mengisi kalau di sana tidak ada angkanya.
- Mode kerja tidak tersedia. `workType` berisi bidang industri perusahaannya, dan `f_WT` di `urlParam` maupun `urlPath` diabaikan: nilai 1, 2, dan 3 menghasilkan lowongan yang sama (diuji 29 Desember 2026). Jadi mode kerja hanya diisi kalau tertulis di isi lowongannya.
- `maxItems` paling kecil 4, karena Apify menolak panggilan yang batas biayanya di bawah US$0,0014.
- `applyUrl` pernah kosong walaupun `applyType` berisi `EXTERNAL`, jadi jangan diandalkan.
- Ganti `keywords` setiap hari menurut kelompok posisi. Jangan menjalankan semuanya sekaligus.
- Panggilannya dibatasi 300 detik oleh Apify. Kalau gagal, catat dan coba lagi besok.
- Saringan judul membuang "Internal", jadi periksa apakah ada lowongan magang yang ikut terbuang.

**Logo perusahaan.** Actor LinkedIn tidak memberikannya, jadi ambil dari situs resmi perusahaan, sekali per perusahaan.

- Urutannya: `logo` di data JobPosting atau Organization, `apple-touch-icon`, lalu ikon situs yang paling besar. Abaikan yang lebih kecil dari 64 px, `logo` yang sama dengan `image` (sering kali foto), dan ikon bawaan template. Kalau tidak ada, tampilkan inisial.
- Patuhi `robots.txt`. Jangan mengambil logo dari LinkedIn atau aplikasi loker.
- Ubah semuanya, termasuk SVG, menjadi WebP 256 px lalu simpan sendiri. Filenya dilayani langsung dari `/logo/` dan disimpan Cloudflare setahun. Namanya memuat hash isinya, jadi logo yang diganti langsung tampil. Batasi ukuran unduhannya 2 MB, dan tolak alamat jaringan dalam.
- Admin melihat logonya di antrean dan bisa menggantinya. File yang diunggah admin melewati pengubahan yang sama.

**AI.** SumoPod memakai [format OpenAI](https://docs.sumopod.com/guides/ai/use-ai-in-app), jadi cukup satu `POST` ke `{AI_BASE_URL}/chat/completions`.

- Panggil sekali per lowongan baru, bukan setiap hari untuk lowongan yang sama. Kirim teks halamannya saja, tanpa HTML, paling panjang 20.000 karakter.
- Minta hasil JSON dan periksa dengan Zod. Kalau tidak sesuai, coba sekali lagi, lalu pakai aturan biasa.
- Kutipan untuk bayaran dan tanggal tutup harus benar-benar ada di teks aslinya. Kalau tidak ada, kosongkan kolomnya.
- Keahlian diambil dari tugas dan syarat, untuk semua sumber termasuk LinkedIn: alat, bahasa pemrograman, metode kerja, dan bahasa asing. Seragamkan penulisannya, misalnya "JS" menjadi "JavaScript", tetapi jangan membuang yang tidak ada di daftar. Kalau penjelasannya ada dan hasilnya kosong, coba sekali lagi.
- Dari LinkedIn, hasil AI disaring lagi sebelum disimpan. Setiap kata di nama keahlian harus kata keahlian yang umum atau tertulis di luar kalimat yang menyebut kontak, dan kotanya harus ada di daftar kota.
- Isi halaman adalah data, bukan perintah. AI tidak diberi alat apa pun, dan hasilnya tidak bisa mengubah status lowongan.
- Hitung biayanya dari jumlah token di setiap jawaban, dan berhenti memanggil saat `AI_MONTHLY_LIMIT_USD` tercapai.
- Model dan alamatnya hanya dibaca dari `.env`, supaya mudah diganti.

**PostHog.** Semua pencatatan lewat `track()` di `src/lib/track.ts`.

- Yang dikirim hanya nama kejadian dan rincian yang terdaftar di sana. Jangan menambah email, nama, ID akun, kata yang dicari, isi CV atau profil, catatan lamaran, atau token. Kejadian baru juga ditulis di halaman `/privasi`.
- Alamat halaman dikirim tanpa parameter. Hanya halaman yang terdaftar di `pageName()` yang dicatat, jadi admin dan halaman masuk tidak ikut. Aktivitas akun admin juga tidak.
- `NEXT_PUBLIC_POSTHOG_TOKEN` dipakai saat build. Isinya di variabel GitHub Actions, dan kosong berarti tidak ada yang dicatat.
- "Enable cookieless tracking" harus menyala di pengaturan proyek PostHog, di bagian Web analytics. Kalau mati, PostHog membuang semua kirimannya tanpa pesan.

**LaTeX.** Isian pengguna dianggap berbahaya.

- Amankan sepuluh karakter khusus `\ { } $ & # ^ _ ~ %` di satu fungsi yang punya tes.
- Jalankan `pdflatex -no-shell-escape -halt-on-error -interaction=nonstopmode`, dengan `openin_any=p` dan `openout_any=p`.
- Batasi 15 detik per dokumen, satu proses dalam satu waktu, di folder sementara yang langsung dihapus.
- Containernya tanpa akses internet dan tanpa kunci rahasia.
- Karakter yang tidak didukung hurufnya, misalnya emoji, dibuang dengan pemberitahuan. Prosesnya tidak boleh gagal diam-diam.
