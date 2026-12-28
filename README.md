# MagangJelas

Papan magang IT untuk mahasiswa Indonesia yang hanya menampilkan magang yang membayar pesertanya.

## Menjalankan di komputer sendiri

Yang dibutuhkan: Node.js 22.18 atau lebih baru, dan Docker yang sedang berjalan.

```sh
git clone https://github.com/Ch4lalala/MagangJelas.git
cd MagangJelas
cp .env.example .env
npm install
docker compose up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

Buka <http://localhost:3000>.

`npm run db:seed` menghapus isi tabel lowongan, perusahaan, dan laporan di database lokal, lalu mengisinya lagi dengan data contoh.

## Masuk sebagai admin

Isi `ADMIN_EMAIL` dan `BETTER_AUTH_SECRET` di `.env`, jalankan ulang `npm run dev`, lalu buka <http://localhost:3000/masuk>. Selama `RESEND_API_KEY` kosong, emailnya ditulis ke folder `.emails/`. Buka tautan di dalamnya untuk masuk ke `/admin`.

## Perintah

| Perintah | Gunanya |
| --- | --- |
| `npm run dev` | Menjalankan web |
| `npm run worker` | Menjalankan pekerjaan berkala. Lowongan dicari setiap hari jam 05.00 WIB kalau `SITE_LAUNCHED=true` |
| `npm run worker -- --sekarang` | Mencari lowongan sekali sekarang, lalu berhenti |
| `npm run isi-awal -- --batas=50` | Pengisian awal sebelum web diumumkan. Tanpa `--batas`, 1.000 lowongan LinkedIn |
| `npm run check` | Lint, typecheck, dan tes unit |
| `npm run test:e2e` | Tes di browser sungguhan. Sekali di awal: `npx playwright install chromium` |
| `npm run db:generate` | Membuat migrasi setelah `src/db/schema.ts` diubah |
| `npm run db:migrate` | Menjalankan migrasi |
| `npm run db:seed` | Mengisi data contoh |
| `docker compose down` | Mematikan database. Tambahkan `-v` untuk menghapus isinya |

Panduan proyeknya ada di `AGENTS.md` dan folder `docs/`.
