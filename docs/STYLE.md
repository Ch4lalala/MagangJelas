# Gaya desain

Sumbernya [file Figma MagangJelas](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG). Tautan ke setiap layar ada di `docs/SCREENS.md`. Kalau dokumen ini berbeda dari Figma, ikuti Figma.

Token siap pakai ada di `design/tokens.css`. Pakai token, jangan menulis kode warna langsung di komponen.

## Warna

| Token | Nama di Figma | Warna | Dipakai untuk |
| --- | --- | --- | --- |
| `ink` | Teks/utama | `#2E2822` | Teks utama, tombol utama, pilihan aktif |
| `ink-muted` | Teks/redup | `#62574B` | Teks pendukung |
| `page` | Latar/halaman | `#F3EEEA` | Latar halaman |
| `panel` | Latar/panel | `#FFFFFF` | Kartu, menu kiri, panel samping |
| `line` | Garis | `#EBE3D5` | Garis pemisah dan garis kartu |
| `cream` | Batu/krem | `#EBE3D5` | Menu aktif, pil terisi, latar kolom papan |
| `stone` | Batu/sedang | `#B0A695` | Titik status, sakelar mati |
| `stone-dark` | Batu/tua, Garis kolom isian | `#776B5D` | Garis kolom isian dan pil saringan |
| `ok` | Status/lolos | `#3E6B4B` | Lolos, Offer |
| `danger` | Status/perlu dicek | `#9E3B2C` | Ditolak, hapus, segera tutup |

Kotak aktivitas dari kosong ke paling sering: `page` dengan garis `line`, `#D6CBBA`, `#B0A695`, `#776B5D`, `#2E2822`.

Warna status selalu ditemani tulisan, jangan warna saja.

## Logo

Huruf J yang berbentuk centang, artinya lowongannya sudah dicek. Filenya ada di `design/logo/`.

| File | Dipakai untuk |
| --- | --- |
| `ikon.svg` | Menu kiri, halaman masuk, halaman error, dan ikon tab (`src/app/icon.svg`) |
| `ikon-di-latar-gelap.svg` | Header admin |
| `apple-icon.png` | Ikon di layar utama HP (`src/app/apple-icon.png`) |

Di header, ikonnya 28 px dengan nama "MagangJelas" di kanannya: 19 px, tebal 800, warna `ink`, jarak 9 px. Tulis namanya sebagai teks, bukan gambar. Jangan mengubah warna atau bentuk ikonnya.

## Huruf

Plus Jakarta Sans, dimuat lewat `next/font/google`. Ketebalan yang dipakai hanya 400, 700, dan 800.

| Nama | Ukuran / tinggi baris | Tebal | Dipakai untuk |
| --- | --- | --- | --- |
| `screen` | 44 / 48 | 800 | Judul halaman. Di HP 32 / 36 |
| `title` | 26 / 32 | 800 | Judul kartu dan panel |
| `subtitle` | 19 / 24 | 700 | Judul bagian |
| `body` | 16 / 24 | 400, 700 | Isi, tombol, isian |
| `small` | 14 / 20 | 400, 700 | Keterangan, label isian |
| `number` | 28 / 32 | 800 | Angka jumlah hasil |

## Tata letak

- Desain digambar di lebar 1440 px. Menu kiri 248 px dan tetap di tempat, isi memakai sisa lebarnya dengan jarak tepi 40 px.
- Daftar lowongan tiga kolom, jarak antarkartu 24 px.
- Panel samping muncul dari kanan, lebar 480 px, di atas penutup gelap.
- Kotak dialog di tengah, lebar 480–520 px.
- Halaman masuk dan halaman error penuh tidak memakai menu kiri.
- Admin memakai menu atas berlatar `ink`, lebar 1280 px, dan hanya untuk komputer.
- Layar HP belum digambar. Sampai desainnya ada, buat supaya nyaman dipakai di lebar 360 px: menu pindah ke bawah atau laci, kartu satu kolom, panel samping selebar layar. Jangan menambah pola baru.

## Komponen

| Komponen | Ukuran | Catatan |
| --- | --- | --- |
| Tombol | Tinggi 48, sudut 8, jarak sisi 20 | Utama (latar `ink`), Garis (garis 1,5 `ink`), Bahaya (latar `danger`), Teks |
| Kolom isian | Label 14 tebal, jarak 6, kotak tinggi 50, sudut 8 | Garis `field` |
| Kolom bulan | Sama, dengan ikon kalender | Membuka pilihan bulan dengan tahun di atasnya |
| Kolom cari | Tinggi 52, sudut 10 | Ikon kaca pembesar di kiri |
| Pil saringan | Tinggi 44, sudut penuh | Terisi memakai latar `cream` |
| Pil keahlian | Tinggi 30 | Terisi `cream` kalau dimiliki pengguna |
| Pil bisa dihapus | Tinggi 30, tanda silang di kanan | Keahlian dan posisi di Profil |
| Kartu lowongan | Sudut 12, garis 1 `line` | Bagian bawah dipisah garis |
| Kartu papan | Lebar mengikuti kolom, sudut 12 | Status dipilih di bagian bawah kartu |
| Kotak centang | 24 px, area tekan 44 px | |
| Pesan singkat | Tinggi 60, latar `ink`, sudut 12 | Di tengah bawah, sekitar 100 px dari tepi |
| Tombol tambah | Lingkaran 32 px, area tekan 44 px | |
| Logo perusahaan | 56 px, sudut 12 | Tanpa logo, tampilkan inisial |

Ikonnya dari Tabler (`@tabler/icons-react`), 20 px dengan garis 2. Bayangan hanya untuk menu pilihan yang melayang.

Logo Google di tombol masuk memakai file resmi dari pedoman merek Google. Jangan digambar ulang atau diubah warnanya.

## Perilaku

- **Urungkan:** setelah menghapus, tampilkan pesan singkat dengan hitungan mundur 10 detik dan tombol "Urungkan". Hitungan berhenti saat kursor atau fokus ada di pesan. Tidak perlu dialog konfirmasi, kecuali hapus akun.
- **Kosong:** setiap halaman kosong menyebut langkah pertama dan punya tombol ke sana.
- **Poin:** isian penjelasan berbentuk poin. Enter membuat poin baru, dan selalu ada poin kosong bertulisan "Tulis poin berikutnya".
- **Papan lamaran:** kartu bisa digeser, dan hal yang sama bisa dilakukan lewat pilihan status. Setiap kolom digulir sendiri.

## Aksesibilitas

- Semua yang bisa diklik bisa dipakai dengan keyboard, dengan fokus yang terlihat.
- Area tekan minimal 44 x 44 px, kecuali tautan di dalam kalimat.
- Setiap tombol yang hanya berisi ikon punya nama, misalnya "Hapus Proyek dari CV".
- Panel dan dialog menahan fokus, ditutup dengan Esc, dan mengembalikan fokus ke tombol asalnya.
- Hormati `prefers-reduced-motion`.

## Tulisan

- Bahasa sehari-hari yang sopan. Pengguna disebut "kamu", web disebut "kami".
- Tombol menyebut hasilnya: "Simpan", "Unduh PDF", "Hapus akun". Hindari "Submit" dan "OK".
- Pesan error menyebut apa yang terjadi dan apa yang bisa dilakukan, tanpa istilah teknis.
- Huruf besar hanya di awal kalimat dan nama. Tidak ada teks yang seluruhnya huruf besar.
- Jangan mengarang angka, testimoni, atau nama perusahaan di halaman publik.

Istilah tetap:

| Indonesia | Inggris |
| --- | --- |
| Lowongan (menu) | Browse |
| Tersimpan | Saved |
| Lamaran saya | My applications |
| Profil | Profile |
| Pengaturan | Settings |
| Posisi, Mode kerja, Kota | Role, Work mode, City |
| Tayang, Bayaran, Lama magang | Posted, Pay, Duration |
| Tanpa aplikasi loker | Hide job boards |
| WFO, Dari rumah (WFH Indonesia) | On-site, Remote (within Indonesia) |
| Sudah melamar, Interview, Offer, Ditolak | Applied, Interview, Offer, Rejected |
| Lamar sekarang | Apply now |
| Aturan lowongan, Privasi | Listing rules, Privacy |

Angka mengikuti bahasanya: "Rp2,5 juta/bulan" dan "Rp2.5M/month".
