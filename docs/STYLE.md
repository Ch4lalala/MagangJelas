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
| `stone` | Batu/sedang | `#B0A695` | Garis pil saringan dan kotak melayang |
| `stone-dark` | Batu/tua, Garis kolom isian | `#776B5D` | Garis kolom isian dan pil saringan |
| `ongoing` | Status/berjalan | `#E3AE0C` | Titik Sudah melamar dan Interview |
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
| Pil Sudah melamar | Tinggi 48, sudut penuh | Latar `stone-dark`, teks `panel`, ikon centang 20 px. Label, bukan tombol |
| Pil bisa dihapus | Tinggi 30, tanda silang di kanan | Keahlian dan posisi di Profil |
| Kartu lowongan | Sudut 12, garis 1 `line` | Bagian bawah dipisah garis. Kalau lama magang tidak ada, "Dibayar" memakai ikon uang, bukan kalender |
| Kartu papan | Lebar mengikuti kolom, sudut 12 | Status dipilih di bagian bawah kartu |
| Kotak centang | 24 px, area tekan 44 px | |
| Pesan singkat | Tinggi 60, latar `ink`, sudut 12 | Di tengah bawah, sekitar 100 px dari tepi |
| Tombol tambah | Lingkaran 32 px, area tekan 44 px | Memanjang jadi nama tombolnya saat disorot |
| Logo perusahaan | 56 px, sudut 12 | Tanpa logo, tampilkan inisial |

Ikonnya dari Tabler (`@tabler/icons-react`), 20 px dengan garis 2. Bayangan hanya untuk menu pilihan yang melayang.

Logo Google di tombol masuk memakai file resmi dari pedoman merek Google. Jangan digambar ulang atau diubah warnanya. Begitu juga logo LinkedIn di sakelar "Tanpa LinkedIn", dari https://brand.linkedin.com/downloads.

## Perilaku

- **Urungkan:** setelah menghapus, tampilkan pesan singkat dengan hitungan mundur 10 detik dan tombol "Urungkan". Hitungan berhenti saat kursor atau fokus ada di pesan. Tidak perlu dialog konfirmasi, kecuali hapus akun.
- **Kosong:** setiap halaman kosong menyebut langkah pertama dan punya tombol ke sana.
- **Poin:** isian penjelasan berbentuk poin. Enter membuat poin baru, dan selalu ada poin kosong bertulisan "Tulis poin berikutnya".
- **Papan lamaran:** kartu dipindah dengan digeser, atau dengan keyboard lewat pegangannya: spasi, panah, lalu spasi lagi. Setiap kolom digulir sendiri.

## Gerakan

Waktu dan easing ada di `design/tokens.css`. Pakai tokennya, jangan menulis angka milidetik di komponen. Gerakannya memakai CSS, tanpa library animasi.

| Token | Nilai | Dipakai untuk |
| --- | --- | --- |
| `duration-press` | 120 ms | Tombol mengecil ke 0,97 dan bulatan sakelar melebar saat ditekan |
| `duration-open` | 240 ms | Menu pilihan membuka dan panahnya berputar, tombol tambah memanjang, sakelar bergeser |
| `duration-slide` | 320 ms | Daftar lowongan masuk 48 px dari kanan (halaman berikutnya) atau dari kiri (sebelumnya) |
| `duration-count` | 500 ms | Angka berjalan ke nilai baru |
| `ease-smooth` | `cubic-bezier(0.22, 0.8, 0.24, 1)` | Semua gerakan di atas, kecuali tombol dan sakelar yang ditekan (`ease-out`) |
| `animate-pulse` | 1,4 detik | Kerangka berdenyut |
| `--skeleton-delay` | 200 ms | Lama memuat sebelum kerangka tampil |

- **Tombol:** aturannya berlaku untuk semua `button`, tautan yang bersudut bulat, dan pilihan berlabel, jadi tidak perlu ditulis lagi di komponen. `public/offline.html` dan `deploy/503.html` tidak memuat token, jadi aturannya ditulis di filenya.
- **Angka:** pakai `Count`. Saat pertama tampil angkanya langsung benar, dan pembaca layar hanya membaca angka akhirnya. Angka di atas 999 berganti tanpa berjalan.
- **Tombol tambah:** pakai `growingButton`. Tulisannya melayang, jadi tidak mendorong isi lain. Di layar sentuh dan jendela di bawah 480 px tetap +, karena tulisannya bisa menutupi judul.
- **Menu pilihan:** pakai `dropdown` di elemen `popover` yang letaknya tepat setelah tombolnya, dan `dropdown-arrow` di panahnya. Jangan memakai `interpolate-size`.
- **Kerangka:** menutupi halaman lama sampai isi baru datang. Yang digambar hanya bagian yang letaknya sudah pasti, supaya tidak ada yang bergeser. Kalau tata letak halaman berubah, sesuaikan `page-skeleton.tsx`. Jangan menambah jeda buatan.
- **Kurangi gerakan:** semuanya mati saat `prefers-reduced-motion` aktif, lewat satu aturan di `design/tokens.css`.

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

Tulis angka bayaran seperti ini: "Rp2,5 juta/bulan".
