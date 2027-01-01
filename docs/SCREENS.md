# Desain di Figma

Semua desain ada di [file Figma MagangJelas](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG). Paket ini sengaja tidak berisi gambar, supaya hanya ada satu acuan.

## Cara memakainya

1. Buka **bagian** yang dipakai di langkah itu dulu, misalnya Kartu lowongan. Ambil ukuran, jarak, huruf, dan warnanya dari Figma, bukan dari perkiraan.
2. Buka **layarnya** untuk melihat susunannya. Kalau satu layar terlalu besar, buka per bagian.
3. Tulis ulang dengan token di `design/tokens.css` dan komponen yang sudah ada. Kode dari alat Figma hanya bahan.
4. Bandingkan tangkapan layar hasilnya dengan layar Figma pada lebar 1440 px.

Yang perlu diingat:

- File Figma hanya dibaca, jangan diubah. Kalau Figma tidak bisa dibuka, berhenti dan beri tahu pemilik. Jangan menebak.
- Semua data di layar hanya contoh. Jangan disalin ke halaman publik.
- Halaman Figma "Versi lama", "Perbandingan warna", "Ditunda", dan "Mahasiswa, HP (nanti)" bukan acuan.
- Layar digambar dalam keadaan versi 1 lengkap. Di tahap awal, menu dan tombol yang belum masuk tahapnya tidak ditampilkan.

## Komponen

| Komponen | Varian | Catatan |
| --- | --- | --- |
| [Logo](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=134-14491) | Utama, Di atas gelap | 28 px di header |
| [Menu kiri](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=22-846) | Satu varian per menu aktif, dengan dan tanpa login | Lebar 248 px |
| [Foto profil](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=54-4124) | Foto, Inisial |  |
| [Tombol](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=2-60) | Utama, Garis, Teks, Bahaya | Tinggi 48 px |
| [Tombol lamar](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=45-3838) |  |  |
| [Tombol simpan ikon](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=45-3844) |  | Di halaman detail |
| [Ikon simpan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=15-267) | Belum, Tersimpan | Di kartu |
| [Tombol tambah](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=74-6250) |  | Lingkaran 32 px |
| [Tautan ikon](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=29-1804) |  | Tinggi 44 px |
| [Kolom cari](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=29-1799) |  | Tinggi 52 px |
| [Kolom isian](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=2-68) |  |  |
| [Kolom bulan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=113-9721) |  | Membuka Pilih bulan |
| [Kotak centang](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=113-9738) | Kosong, Dicentang |  |
| [Pil saringan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=29-1777) | Kosong, Terisi |  |
| [Pil sakelar](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=29-1798) | Mati, Nyala |  |
| [Pil bisa dihapus](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=115-10876) |  |  |
| [Keahlian](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=15-310) | Biasa, Dimiliki | Dimiliki baru dipakai di tahap 4 |
| [Tag](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=2-63) |  |  |
| [Kartu lowongan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=15-921) | Baru, Segera tutup, Biasa |  |
| [Logo perusahaan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=15-295) | Satu varian per perusahaan contoh | Ambil ukurannya saja, bukan logonya |
| [Kartu papan lamaran](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=35-2669) |  |  |
| [Pesan singkat](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=95-7318) | Urungkan, Gagal |  |

Ikonnya ada di halaman Figma "Fondasi" dengan nama `Ikon/...`. Namanya sama dengan ikon Tabler, jadi ambil dari `@tabler/icons-react`.

## Bagian lain yang dipakai berulang

Belum menjadi komponen di Figma, tetapi sebaiknya menjadi satu komponen di kode.

| Bagian |
| --- |
| [Kaki halaman](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=16-548) |
| [Kepala halaman dan saringan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=16-248) |
| [Nomor halaman, di bawah kartu](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=61-6018) |
| [Menu pilihan yang melayang](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=33-2408) |
| [Panel samping](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=27-1573) |
| [Kotak dialog](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=78-7304) |
| [Kotak masuk di atas halaman](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=102-8582) |
| [Keadaan kosong](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-7867) |
| [Isi detail lowongan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=46-3763) |
| [Papan lamaran](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=36-2703) |
| [Pilihan status lamaran](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=69-6426) |
| [Aktivitas harian](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=36-2980) |
| [Perjalanan lamaran](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=37-3233) |
| [Pilih bulan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=113-10136) |
| [Logo Google](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=71-6169) |

## Layar

### Lowongan

Letak: `/`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 1.2 | [lowongan-daftar](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=16-242) | Daftar biasa |
| 1.2 | [lowongan-daftar-nomor-halaman](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=61-5992) | Lebih dari 12 lowongan |
| 1.3 | [lowongan-hasil-pencarian](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=32-2058) | Setelah mencari |
| 1.3 | [lowongan-filter-posisi](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=40-3455) |  |
| 1.3 | [lowongan-filter-mode-kerja](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=30-1640) |  |
| 1.3 | [lowongan-filter-kota](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=33-2304) |  |
| 1.3 | [lowongan-filter-tayang](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=31-1849) |  |
| 1.3 | [lowongan-filter-lama-magang](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=84-6919) |  |
| 1.3 | [lowongan-tanpa-hasil](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-7433) | Tombol Buat alert baru ada di tahap 2 |
| 1.2 | [belum-masuk-lowongan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=87-7509) | Tahap 1 hanya menu yang sudah jadi |
| 2.1 | [masuk-kotak-simpan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=102-7848) | Menekan simpan tanpa akun |
| 2.3 | [alert-buat](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=27-1534) | Panel kanan |
| 2.3 | [alert-ganti](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=190-8534) | Kalau sudah punya alert |
| 4.3 | [kosong-lowongan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-7051) | Akun baru, ajakan isi keahlian |

### Detail lowongan

Letak: `/lowongan/[slug]`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 1.4 | [detail](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=16-552) |  |
| 1.4 | [detail-diterjemahkan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=158-14814) | Lowongan yang aslinya berbahasa Inggris |
| 1.4 | [detail-hanya-di-linkedin](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=163-11188) | Data, keahlian, dan tautan |
| 1.4 | [detail-lamar-lewat-email](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=166-11006) | Gmail di laptop, aplikasi email di HP |
| 1.5 | [detail-laporkan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=27-1600) | Panel kanan |
| 3.1 | [masuk-kotak-lamar](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=102-7576) | Menekan Lamar tanpa akun |
| 3.1 | [detail-sepulang-melamar](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=22-1280) | Pertanyaan Sudah melamar? |
| 3.1 | [detail-sudah-melamar](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=46-4077) | Label Sudah melamar, bukan tombol |
| 3.1 | [detail-tutup-pernah-melamar](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=127-12750) | Hanya untuk yang pernah melamar |

### Halaman aturan

Letak: `/aturan-lowongan`, `/privasi`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 1.9 | [aturan-lowongan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=78-6788) |  |
| 1.9 | [kebijakan-privasi](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=78-7040) |  |

### Admin

Letak: `/admin`, `/admin/laporan`, `/admin/perusahaan`, `/admin/tambah`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 1.7, 1.8 | [admin-antrean](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=5-236) |  |
| 1.8 | [admin-antrean-linkedin](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=143-11405) | Tidak ada di situs resmi |
| 1.7 | [admin-antrean-lamar-lewat-email](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=168-10847) | Kolom Kepada dan Subjek |
| 1.7 | [admin-laporan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=128-10961) |  |
| 1.7, 1.8 | [admin-perusahaan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=5-328) |  |
| 1.7 | [admin-tambah-lowongan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=129-10993) |  |
| 1.7 | [admin-tambah-lowongan-lamar-lewat-email](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=168-10993) | Kolomnya sama di Ubah isi |

### Masuk

Letak: `/masuk`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 1.6, 2.1 | [masuk](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=27-2008) | Tahap 1 hanya untuk admin, tanpa Google |
| 1.6 | [masuk-cek-email](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=53-3945) |  |
| 2.1 | [masuk-isi-nama](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=53-3965) | Akun baru lewat email, boleh dilewati |

### Tersimpan

Letak: `/tersimpan`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 2.2 | [tersimpan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=65-6277) |  |
| 2.2 | [kosong-tersimpan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-7688) |  |
| 2.2 | [belum-masuk-tersimpan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=87-7938) |  |
| 2.2 | [urungkan-tersimpan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=95-8070) |  |

### Pengaturan

Letak: `/pengaturan`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 2.3 | [pengaturan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=56-4623) | Ditambah isian nama, tidak ada di Figma |
| 2.3 | [pengaturan-hapus-akun](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=78-7256) | Ketik "hapus" |
| 2.3 | [kosong-pengaturan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-9145) |  |
| 2.3 | [belum-masuk-pengaturan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=87-8858) | Bahasa tetap bisa diganti |
| 2.3 | [urungkan-alert](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=95-8556) |  |

### Email

Letak: Email masuk dan email alert harian

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 1.6 | [email-masuk](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=181-14819) | Logonya `apple-icon.png` dari magangjelas.web.id |
| 2.3 | [alert-email](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=17-718) |  |

### Lamaran saya

Letak: `/lamaran`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 3.2 | [lamaran-papan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=36-2591) |  |
| 3.2 | [lamaran-papan-penuh](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=61-4666) | Kolom digulir sendiri |
| 3.2 | [lamaran-geser-kartu](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=36-3776) |  |
| 3.2 | [lamaran-pilih-status](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=36-4457) | Kolom Interview |
| 3.2 | [lamaran-pilihan-kartu](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=173-10299) | Sudah melamar, Offer, dan Ditolak |
| 3.2 | [lamaran-tulis-catatan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=69-5926) |  |
| 3.3 | [lamaran-aktivitas-hover](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=76-6246) |  |
| 3.3 | [lamaran-aktivitas-rincian](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=76-6814) | Setelah kotak diklik |
| 3.3 | [lamaran-aktivitas-tahun](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=186-9567) | Dropdown tahun terbuka |
| 3.2 | [kosong-lamaran](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-7877) |  |
| 3.2 | [belum-masuk-lamaran](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=87-8120) |  |
| 3.2 | [urungkan-lamaran](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=95-7355) |  |

### Profil

Letak: `/profil`

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 4.1 | [profil](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=16-626) |  |
| 4.2 | [profil-unggah-cv](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=27-1787) | Panel kanan |
| 4.2 | [profil-periksa-hasil-cv](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=27-1885) | Sebelum disimpan |
| 4.1 | [profil-ubah-ringkasan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=110-9486) |  |
| 4.1 | [profil-ubah-pendidikan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=110-9629) |  |
| 4.1 | [profil-ubah-pengalaman](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=110-9800) |  |
| 4.1 | [profil-ubah-proyek](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=110-9971) |  |
| 4.1 | [profil-ubah-bahasa](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=110-10137) |  |
| 4.1 | [profil-pilih-bulan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=113-9883) | Pilihan bulan |
| 4.1 | [kosong-profil](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-8972) |  |
| 4.1 | [belum-masuk-profil](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=87-8675) |  |
| 4.1 | [urungkan-profil](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=95-8366) |  |
| 5.1 | [profil-setelah-ditambah](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=110-9128) | Bagian buatan sendiri |
| 5.1 | [profil-tidak-tampil-di-cv](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=114-10344) |  |

### CV

Letak: `/cv`. Tahap 5 ditunda sampai ada pengguna.

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 5.1 | [cv](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=26-1303) |  |
| 5.1 | [cv-tambah-bagian](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=108-8170) |  |
| 5.1 | [cv-isi-bagian-baru](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=108-8244) |  |
| 5.1 | [cv-setelah-ditambah](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=108-8318) |  |
| 5.1 | [cv-ubah-bagian](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=108-8392) |  |
| 5.1 | [cv-bagian-dihapus](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=114-9945) | Dengan Urungkan |
| 5.1 | [cv-tampilkan-lagi](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=114-10113) |  |
| 5.1 | [kosong-cv](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-8636) |  |
| 5.1 | [belum-masuk-cv](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=87-8305) |  |

### Cover letter

Letak: `/cover-letter`. Tahap 5 ditunda sampai ada pengguna.

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 5.2 | [cover-letter](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=26-1535) |  |
| 5.2 | [cover-letter-pilih-lowongan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=118-10878) | Panel kanan |
| 5.2 | [cover-letter-baru](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=125-11091) | Unduh belum aktif |
| 5.2 | [kosong-cover-letter](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=89-8781) |  |
| 5.2 | [kosong-cover-letter-pilih](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=125-10930) |  |
| 5.2 | [belum-masuk-cover-letter](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=87-8491) |  |
| 5.2 | [urungkan-cover-letter](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=118-10711) |  |

### Error

Letak: Lihat bagian Halaman error di PRD

| Langkah | Layar | Catatan |
| --- | --- | --- |
| 1.9 | [error-404](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-8248) |  |
| 1.4 | [error-410-lowongan-tutup](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-8441) |  |
| 1.9 | [error-500](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-8861) |  |
| 1.9 | [error-503](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-8879) | HTML biasa dari Caddy |
| 1.9 | [error-internet-terputus](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-8893) |  |
| 1.9 | [error-daftar-gagal-dimuat](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-9463) |  |
| 1.6 | [error-tautan-kedaluwarsa](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-8910) | Tahap 1 untuk admin |
| 2.1 | [error-perlu-masuk-lagi](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-9095) |  |
| 1.6 | [error-429](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-9279) | Tahap 1 untuk admin |
| 2.2 | [error-gagal-menyimpan](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG?node-id=92-9666) |  |

