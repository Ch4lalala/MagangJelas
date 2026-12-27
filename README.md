# Paket panduan MagangJelas untuk agent

Berisi semua yang dibutuhkan agent untuk membangun webnya. Belum ada kode aplikasinya.

## Cara pakai

1. Buat folder proyek kosong, lalu salin seluruh isi paket ini ke dalamnya, termasuk `.claude` dan `.env.example` yang namanya diawali titik.
2. Buka folder itu dengan agent-mu. Pastikan Figma sudah tersambung.
3. Kirim perintah pertama ini:

> Baca AGENTS.md, docs/PRD.md, dan docs/INSTRUCT.md. Kerjakan langkah 1.1 saja. Jalankan hasilnya dan tunjukkan buktinya sebelum lanjut.

Untuk langkah berikutnya, ganti nomornya.

## Isinya

| File | Untuk apa |
| --- | --- |
| `AGENTS.md` | Aturan utama yang dibaca agent setiap saat |
| `CLAUDE.md` | Mengarahkan Claude Code ke `AGENTS.md` |
| `.claude/agents/pemeriksa.md` | Agent kedua yang mencoba fiturnya dan mencari yang rusak |
| `docs/PRD.md` | Salinan PRD |
| `docs/INSTRUCT.md` | Urutan kerja dan cara membuktikan setiap langkah |
| `docs/STACK.md` | Teknologi dan versinya |
| `docs/STYLE.md` | Panduan desain dan tulisan |
| `docs/SCREENS.md` | Tautan Figma untuk setiap komponen dan layar |
| `docs/DATABASE.md` | Rancangan tabel |
| `docs/DEPLOY.md` | Pemasangan di VPS |
| `design/` | Token warna dan huruf, serta logo |
| `templates/latex/` | Template CV dan cover letter |
| `.env.example` | Daftar kunci yang perlu diisi |

Kalau PRD di Claude Docs berubah, perbarui juga `docs/PRD.md`.
