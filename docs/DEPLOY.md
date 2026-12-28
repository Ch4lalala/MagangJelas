# Pemasangan di VPS

VPS SumoPod: Ubuntu, RAM 4 GB, penyimpanan 60 GB. Agent menyiapkan filenya. Perintah di server dijalankan hanya setelah pemilik setuju.

## Susunan

```
Internet → Caddy (HTTPS) → web (Next.js)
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

- `pg_dump` setiap hari, dienkripsi, lalu dikirim ke penyimpanan di luar VPS.
- Hapus otomatis cadangan lama. Lamanya menunggu keputusan pemilik, karena angkanya ditulis di kebijakan privasi.
- Cadangan dianggap ada hanya setelah pernah dicoba dikembalikan.
- Beri tahu pemilik lewat email kalau pencadangan gagal.

## Yang disiapkan pemilik

| Yang dibutuhkan | Dipakai untuk | Tahap |
| --- | --- | --- |
| Domain dan pengaturan DNS | Alamat web | 1 |
| Akses SSH dengan kunci | Pemasangan | 1 |
| Akun GitHub | Kode dan build | 1 |
| Kunci Resend dan verifikasi domain | Email masuk dan alert | 1 |
| Penyimpanan cadangan | Salinan database | 1 |
| Kunci SumoPod AI dan saldonya | Membaca dan menerjemahkan lowongan | 1 |
| Kunci Brave Search API | Mencari perusahaan baru | 1 |
| Token Apify | Menemukan lowongan dari LinkedIn | 1 |
| OAuth Client Google | Masuk dengan Google | 2 |

Kunci dan kata sandi diisi pemilik langsung ke `.env` di server atau ke GitHub Secrets, tidak lewat chat.
