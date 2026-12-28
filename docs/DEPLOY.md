# Pemasangan di VPS

VPS SumoPod: Ubuntu 24.04, RAM 4 GB, penyimpanan 60 GB. Agent menyiapkan filenya. Perintah di server dijalankan hanya setelah pemilik setuju.

## Keadaan per 28 Desember 2026

| Yang disiapkan pemilik | Keadaan |
| --- | --- |
| Domain `magangjelas.web.id` | Aktif di Cloudflare. Catatan `A` belum dibuat |
| Resend | Domainnya sudah Verified, kuncinya ada di pemilik |
| Cloudflare R2 | Bucket `magangjelas-backup` sudah dibuat, kuncinya ada di pemilik |
| VPS | Masuk dari Mac pemilik dengan `ssh magangjelas`, sebagai `ubuntu` dengan kunci. Server masih kosong, belum ada Docker, dan ada 308 pembaruan yang belum dipasang |

## Aturan bekerja di server

1. Sebelum mengubah apa pun, tunjukkan daftar langkah beserta perintahnya, lalu tunggu pemilik menulis "setuju". Perintah yang hanya membaca boleh dijalankan.
2. Jangan mematikan login kata sandi sebelum login kunci terbukti dari jendela kedua dan pemilik setuju.
3. Jangan meminta, menampilkan, atau mencatat kunci rahasia. Siapkan `.env` di server dengan isian kosong, lalu beri tahu pemilik cara mengisinya. Pemeriksaannya cukup menyebut mana yang masih kosong.
4. Periksa akun apa saja yang ada di server, dan apakah port 80 dan 443 perlu dibuka di panel SumoPod. Laporkan sebelum mengubahnya.
5. Jam server bukan WIB. Jangan mengandalkannya untuk jadwal dan tanggal.

## Susunan

```
Internet → Cloudflare → Caddy (HTTPS) → web (Next.js)
                                          ├── postgres
                        worker ───────────┘
           latex (tahap 5, tanpa internet)
```

Semuanya berjalan lewat Docker Compose.

| Container | Batas RAM awal | Catatan |
| --- | --- | --- |
| caddy | 128 MB | Sertifikat otomatis dan halaman 502–504 |
| web | 768 MB | Hasil build `standalone` |
| worker | 384 MB | Pekerjaan berkala |
| postgres | 1 GB | Data di volume tetap |
| latex | 512 MB | Mulai tahap 5 |

Totalnya sekitar 2,8 GB, sisanya untuk Ubuntu. Tambahkan swap 2 GB. Sesuaikan batasnya setelah melihat pemakaian asli dengan `docker stats`.

## Domain dan Cloudflare

Alamatnya `magangjelas.web.id`, dibeli di DomaiNesia. Cloudflare paket gratis hanya berada di depan. Seluruh aplikasi tetap di VPS.

1. Pemilik menambahkan domainnya di Cloudflare, lalu mengganti nameserver di DomaiNesia. DNSSEC di DomaiNesia harus mati saat nameserver diganti.
2. Buat catatan `A` untuk `magangjelas.web.id` dan `www` ke IP VPS, dengan status **DNS only**.
3. Jalankan Caddy sampai sertifikatnya terbit. `www` dialihkan ke alamat tanpa `www`.
4. Atur SSL/TLS Cloudflare ke **Full (strict)**, lalu nyalakan proxy.
5. Masukkan catatan DNS dari Resend untuk mengirim email.

- Jangan menyalakan "Cache Everything". Yang disimpan Cloudflare hanya file statis. Halaman login, admin, dan halaman yang berisi data pengguna memakai `Cache-Control: private, no-store`.
- Alamat asli pengunjung diambil dari `CF-Connecting-IP`, dan hanya dipercaya kalau permintaannya datang dari [alamat Cloudflare](https://www.cloudflare.com/ips/). Atur lewat `trusted_proxies` di Caddy.
- Kalau web lebih lambat dari jaringan Telkom, kembalikan ke **DNS only**. Webnya harus tetap jalan tanpa proxy.

## Pengisian awal

Dijalankan di VPS, 2 sampai 3 hari sebelum web diumumkan, supaya webnya tidak kosong.

| | `npm run isi-awal` | Jadwal harian |
| --- | --- | --- |
| LinkedIn | `r2592000`, bergantian untuk semua kelompok posisi, total paling banyak 1.000 | `r604800`, paling banyak 100 |
| Pencarian Brave | Paling banyak 100 | 30 |
| Halaman karier | Semua perusahaan pantauan | Sama |
| Batas biaya AI | US$1, terpisah dari batas bulanan | `AI_MONTHLY_LIMIT_USD` |

- Terima `--batas=50` untuk percobaan. Batas ini berlaku untuk jumlah lowongan LinkedIn.
- Pakai kode, saringan, dan pemeriksaan data dobel yang sama dengan jadwal harian. Hasilnya tetap `pending`.
- Aman dijalankan ulang kalau terhenti di tengah: yang sudah tercatat tidak dibaca AI lagi.
- Urutannya: percobaan 50, pemilik setuju, jalankan penuh, pemilik memeriksa antrean, lalu `SITE_LAUNCHED=true`.

## Alur rilis

1. GitHub Actions menjalankan `npm run check` dan tes browser.
2. Image dibuat di GitHub Actions, lalu disimpan di GitHub Container Registry. Jangan build di VPS.
3. VPS mengambil image dengan nomor commit, bukan `latest`.
4. Cadangkan database, jalankan migrasi, lalu ganti containernya.
5. Buka halaman utama, satu detail, dan `/admin`. Kalau rusak, kembali ke image sebelumnya.

Migrasi harus tetap cocok dengan versi aplikasi sebelumnya, supaya langkah 5 bisa dilakukan.

## Keamanan server

- Login SSH hanya dengan kunci. Kata sandi dan login root dimatikan setelah kuncinya terbukti bekerja di jendela kedua.
- Yang terbuka ke internet hanya port 22, 80, dan 443.
- Jangan menulis `ports:` untuk postgres. Docker melewati aturan UFW, jadi portnya bisa terbuka walaupun UFW aktif.
- Aplikasi berjalan sebagai pengguna biasa di dalam container.
- Pembaruan keamanan Ubuntu otomatis.
- `.env` hanya bisa dibaca pemiliknya, dan tidak pernah masuk image.

## Halaman saat aplikasi mati

Caddy menampilkan file HTML biasa untuk 502, 503, dan 504, dengan CSS di dalam filenya. Halamannya mencoba lagi setiap 30 detik. Desainnya `error-503`, filenya `deploy/503.html`, dan ketiganya dijawab dengan kode 503.

## Cadangan

- `pg_dump` setiap hari, dienkripsi, lalu dikirim ke Cloudflare R2. Kunci R2-nya hanya bisa membuka satu bucket cadangan itu.
- Hapus otomatis cadangan yang lebih dari 30 hari. Angkanya sama dengan yang ditulis di kebijakan privasi.
- Kunci enkripsinya juga disimpan pemilik di luar VPS. Tanpa kunci itu, cadangannya tidak bisa dibuka lagi.
- Cadangan dianggap ada hanya setelah pernah dicoba dikembalikan.
- Beri tahu pemilik lewat email kalau pencadangan gagal.

## Yang disiapkan pemilik

| Yang dibutuhkan | Dipakai untuk | Tahap |
| --- | --- | --- |
| Domain | Sudah ada: `magangjelas.web.id` | 1 |
| Akun Cloudflare, dan nameserver DomaiNesia yang diarahkan ke sana | DNS dan perlindungan | 1 |
| Akses SSH dengan kunci | Pemasangan | 1 |
| Akun GitHub | Kode dan build | 1 |
| Kunci Resend dan verifikasi domain | Email masuk dan alert | 1 |
| Bucket Cloudflare R2 dan kuncinya | Salinan database | 1 |
| Kunci SumoPod AI dan saldonya | Membaca dan menerjemahkan lowongan | 1 |
| Kunci Brave Search API | Mencari perusahaan baru | 1 |
| Token Apify | Menemukan lowongan dari LinkedIn | 1 |
| OAuth Client Google | Masuk dengan Google | 2 |

Kunci dan kata sandi diisi pemilik langsung ke `.env` di server atau ke GitHub Secrets, tidak lewat chat.
