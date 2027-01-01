# MagangJelas

Papan magang IT untuk mahasiswa Indonesia yang hanya menampilkan magang yang membayar pesertanya.

## Baca sebelum mulai

| File | Isinya |
| --- | --- |
| `docs/PRD.md` | Apa yang dibangun dan aturannya. Kalau file lain bertentangan dengan PRD, PRD yang benar |
| `docs/INSTRUCT.md` | Urutan kerja per tahap dan cara membuktikan hasilnya |
| `docs/STACK.md` | Teknologi, versi, dan struktur folder |
| `docs/DATABASE.md` | Tabel dan aturan data |
| `docs/STYLE.md` | Warna, huruf, ukuran komponen, dan gaya tulisan |
| `docs/SCREENS.md` | Cara memakai Figma, serta tautan ke setiap komponen dan 97 layar |
| `docs/DEPLOY.md` | Cara memasang di VPS |

Baca PRD dan INSTRUCT penuh sekali di awal. Yang lain dibuka saat bagiannya dikerjakan. Setiap langkah di INSTRUCT punya daftar "Desain di Figma". Buka semua tautannya sebelum menulis tampilannya. File Figma hanya dibaca, jangan diubah.

## Tiga aturan kerja

Ketiganya berlaku untuk setiap perubahan, tanpa kecuali.

### 1. Ubah sesedikit mungkin

- Cari dulu kode yang sudah ada. Pakai atau rapikan itu sebelum menulis yang baru.
- Kalau masalahnya bisa selesai dengan menghapus kode, hapus. Pilihan urutannya: hapus, ubah, baru tambah.
- Jangan membuat abstraksi, opsi, atau file untuk kebutuhan yang belum ada di tahap ini.
- Jangan menambah pustaka kalau browser, Next.js, atau PostgreSQL sudah bisa melakukannya.
- Jangan merapikan kode yang tidak berhubungan dengan tugas. Kalau menemukan masalah lain, laporkan saja.
- Sebelum selesai, baca ulang diff-nya dan buang setiap baris yang tidak diperlukan.

Sedikit bukan berarti kurang. Validasi di server, penanganan error, aksesibilitas, dan keamanan tetap wajib ada.

### 2. Tanpa komentar yang mengulang kode

- Jangan menulis komentar yang isinya sama dengan kodenya. Hapus kalau menemukannya di file yang sedang diubah.
- Komentar hanya untuk alasan yang tidak terlihat dari kode, misalnya batas dari layanan luar atau aturan PRD yang tidak biasa.
- Kalau kode perlu dijelaskan, perbaiki namanya dulu.

```ts
// Buruk: mengulang kode
// ambil lowongan yang tayang
const jobs = await getPublishedJobs();

// Baik: alasannya tidak terlihat dari kode
// Resend gratis hanya 100 email per hari, 20 sisanya untuk tautan masuk
const ALERT_DAILY_LIMIT = 80;
```

### 3. Belum dijalankan berarti belum selesai

Lolos compile, typecheck, lint, atau tes unit **bukan** bukti fiturnya jalan. Sebelum bilang selesai:

1. Jalankan aplikasinya dengan database yang berisi data contoh.
2. Pakai fiturnya sungguhan di browser, dari awal sampai akhir, seperti pengguna.
3. Coba juga keadaan yang gagal: isian kosong, belum masuk, data kosong, dan server error.
4. Muat ulang halaman, lalu pastikan datanya benar-benar tersimpan.
5. Bandingkan tangkapan layarnya dengan layar Figma di langkah itu, pada lebar 1440 px. Cek juga di lebar 360 px.
6. Lihat log server dan konsol browser. Error yang muncul di situ harus dibereskan.

Laporan selesai harus memuat:

```
Yang dijalankan : langkah persis yang dilakukan
Yang terlihat   : hasilnya di layar, dengan tangkapan layar
Yang belum dicek: bagian yang tidak sempat atau tidak bisa dijalankan, dan alasannya
```

Kalau ada yang tidak bisa dijalankan, misalnya kunci API belum ada, tulis "belum terbukti". Jangan tulis "selesai", "seharusnya jalan", atau "sudah beres".

## Aturan produk yang tidak boleh dilanggar

- **Tidak ada lowongan yang meminta uang dari peserta.** Lowongan unpaid juga ditolak, walaupun kolom gajinya terisi angka.
- **Tidak ada lowongan yang tampil tanpa disetujui admin,** termasuk yang diambil otomatis.
- Semua lowongan bisa dibaca tanpa login, tanpa bagian yang diblur.
- Lowongan yang dilaporkan tetap tampil sampai admin memutuskan.
- Hak akses diperiksa di server. Menyembunyikan tombol saja tidak cukup.
- Halaman admin dan dokumen milik orang lain menjawab 404, bukan 403.
- Scraping hanya dari sumber yang diizinkan di PRD. Glints, JobStreet, dan Indeed tidak boleh. LinkedIn hanya lewat Apify, dengan batasan di PRD. Kode kita sendiri tidak pernah membuka LinkedIn, dan isi lowongannya tidak pernah disimpan atau ditampilkan.
- Tidak ada fitur AI untuk pengguna di versi 1. AI hanya dipakai worker untuk membaca dan menerjemahkan lowongan, dan tidak pernah menerima data pengguna.
- Fitur yang belum masuk tahapnya tidak dibuat, dan menunya tidak ditampilkan.

## Tanya pemilik dulu

- Mengubah atau menambah sesuatu yang tidak ada di PRD.
- Mengganti teknologi di `docs/STACK.md` atau menambah layanan berbayar.
- Menghapus data, mengubah tabel yang sudah berisi data asli, atau memasang ke VPS.
- Mengirim email ke alamat selain alamat pemilik.

Hanya kalimat persis **"setuju pasang"** dari pemilik yang berarti boleh memasang ke server. Jawaban "setuju" saja berarti pemilik setuju dengan isi pekerjaannya, bukan dengan pemasangannya. Kalau ragu, tanya dulu.

Hal kecil yang tidak disebut di PRD boleh diputuskan sendiri, lalu dicatat di laporan.

## Kebiasaan kode

- Nama di kode memakai bahasa Inggris. Teks yang dibaca pengguna berbahasa Indonesia dan ditulis langsung di komponennya.
- Server Component secara bawaan. `"use client"` hanya untuk bagian yang memang interaktif.
- Semua isian divalidasi di server.
- Saringan, urutan, dan nomor halaman disimpan di alamat halaman, supaya bisa dibagikan dan tombol kembali berfungsi.
- Waktu disimpan sebagai UTC dan ditampilkan dalam WIB.
- Rahasia hanya di `.env`, tidak pernah masuk Git atau log.
- Next.js di proyek ini mungkin lebih baru dari yang kamu ingat. Baca `node_modules/next/dist/docs/` sebelum memakai API-nya.

## Perintah

Buat perintah ini di langkah pertama tahap 1, lalu jaga supaya selalu jalan.

| Perintah | Gunanya |
| --- | --- |
| `npm run dev` | Menjalankan web |
| `npm run worker` | Menjalankan pekerjaan berkala. Tambahkan `-- --sekarang` untuk mencari lowongan sekali |
| `npm run check` | Lint, typecheck, dan tes unit |
| `npm run test:e2e` | Tes di browser sungguhan |
| `npm run db:migrate` | Menjalankan migrasi |
| `npm run db:seed` | Mengisi data contoh |
