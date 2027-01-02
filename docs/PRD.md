# PRD MagangJelas versi 1

Salinan tanggal 28 Desember 2026. Versi terbarunya ada di [Claude Docs](https://claude.ai/artifact/XNtnF9xwEpjDt3zYSnbH37).

## Ringkasan

MagangJelas adalah papan magang IT untuk mahasiswa Indonesia yang hanya menampilkan magang yang membayar pesertanya.

Selain mencari lowongan, mahasiswa bisa melacak lamaran di tempat yang sama, jadi tidak perlu spreadsheet terpisah.

Versi 1 khusus untuk mahasiswa. Lowongannya dicari di internet oleh pemilik web, dan perusahaan belum bisa memasang sendiri.

Masalahnya, bayaran magang sering tidak jelas sebelum melamar. Dari 19 magang remote yang dicek untuk prototipe, 6 berjudul *unpaid*, dan 4 di antaranya tetap menampilkan angka gaji.

| Pengguna | Yang dibutuhkan |
| --- | --- |
| Mahasiswa IT | Menemukan magang yang bayaran, mode kerja, dan tanggal tutupnya jelas, lalu melacak semua lamarannya |
| Admin (pemilik web) | Mengumpulkan lowongan dari internet dan memeriksanya dengan cepat |

Konsep awalnya, dengan tampilan yang berbeda dari desain sekarang, ada di [prototipe](https://claude.ai/artifact/S3URqXuq6PuLYfeTiFryy7).

## Tujuan

Versi 1 berhasil kalau ada orang yang mengunjungi web ini. Usulan ukurannya: 100 pengunjung berbeda dalam 30 hari pertama setelah tayang.

Karena tujuannya pengunjung, semua lowongan harus bisa dibaca tanpa login dan bisa ditemukan lewat Google. Pemasukan belum menjadi target versi 1.

## Tahapan

Web sudah bisa tayang setelah tahap 1. Tahap berikutnya menambah alasan bagi mahasiswa untuk kembali. Menu yang belum jadi tidak ditampilkan dulu.

1. **Lowongan:** daftar, filter, halaman detail, lapor lowongan, dan semua fitur admin.
2. **Akun:** login, simpan lowongan, dan alert harian lewat email.
3. **Lamaran saya:** status lamaran, aktivitas harian, dan ringkasan.
4. **Profil:** isi profil sendiri atau dari scan CV, dan urutan “Paling cocok”.
5. **Dokumen:** pembuat CV, lalu cover letter. Ditunda sampai ada pengguna, jadi menunya tidak ditampilkan dan tidak dijanjikan di halaman mana pun.

## Aturan lowongan

Lowongan tampil hanya kalau memenuhi semua aturan ini, dari sumber mana pun asalnya.

| Kode | Hal | Aturan |
| --- | --- | --- |
| A1 | Biaya | Peserta tidak membayar apa pun: tidak ada uang pendaftaran, deposit, atau biaya program |
| A2 | Bidang | Semua magang yang berhubungan dengan IT, dari software, data, dan game sampai jaringan dan desain produk digital |
| A3 | Bayaran | Harus dibayar. Kalau angkanya tidak ditulis, lowongan tampil dengan label “Dibayar” |
| A4 | Unpaid | Ditolak kalau judul atau isinya menyebut *unpaid*, walaupun kolom gajinya terisi angka |
| A5 | Mode kerja | WFO, hybrid, WFH Indonesia, atau WFH global. Kalau sumbernya tidak menulis, diberi label “belum ditulis” |
| A6 | WFH luar negeri | Hanya yang jelas menerima pelamar dari Indonesia atau dari seluruh dunia |
| A7 | Tanggal tutup | Hilang otomatis setelah tanggal tutup lewat |
| A8 | Tanpa tanggal tutup | Hilang otomatis 30 hari setelah terakhir dicek (usulan) |
| A9 | Sumber | Nama dan tautan sumber selalu tercatat untuk admin, dan tidak ditampilkan ke pengunjung. Halaman detail hanya menulis lewat apa melamarnya |
| A10 | Lowongan dobel | Kalau ada di beberapa tempat, tampil sekali dan tautan web perusahaan diutamakan |
| A11 | Logo | Dipakai hanya untuk menunjukkan siapa yang membuka lowongan, tanpa kesan bekerja sama. Kalau tidak ada, diganti inisial perusahaan |

[Google juga melarang](https://developers.google.com/search/docs/appearance/structured-data/job-posting) lowongan yang memungut bayaran dari pelamar, yang sudah tutup, dan yang dipasang tanpa izin perusahaannya. Lowongan versi 1 dicari di internet tanpa izin tiap perusahaan, jadi targetnya hasil pencarian Google biasa, bukan kotak lowongan khususnya.

## Fitur versi 1

### Mahasiswa

| Kode | Fitur | Tahap | Selesai kalau |
| --- | --- | --- | --- |
| M1 | Daftar lowongan | 1 | Lowongan tampil sebagai kartu, 12 per halaman dengan nomor halaman, dan bisa dibaca tanpa login |
| M2 | Cari dan saring | 1 | Bisa disaring menurut posisi, mode kerja, kota, waktu tayang (24 jam, 7 hari, atau 30 hari terakhir), lama magang (sampai 3 bulan, 4–6 bulan, atau lebih dari 6 bulan), peserta (mahasiswa aktif atau fresh graduate), dan sakelar “Tanpa LinkedIn”, lalu diurutkan menurut terbaru atau tanggal tutup. Setiap saringan bisa direset sendiri atau sekaligus |
| M3 | Halaman detail | 1 | Setiap lowongan punya alamat sendiri yang bisa dibagikan, lengkap dengan syarat, keahlian, penjelasan singkat perusahaan, dan kapan terakhir dicek. Sumbernya tidak ditampilkan, supaya pengunjung melamar lewat tombol lamar. Lowongan yang hanya ada di LinkedIn menampilkan datanya, ditambah penjelasan yang ditulis sendiri oleh admin |
| M4 | Melamar | 1 | Tombolnya membuka halaman apply perusahaan, atau sumber aslinya kalau perusahaan tidak punya halaman sendiri. Kalau perusahaan meminta pelamar mengisi formulir, misalnya Google Forms, tombolnya membuka formulir itu. Kalau lamarannya lewat email, tombolnya menjadi “Lamar lewat email” dan membuka email baru yang sudah berisi alamat dan subjek: Gmail di laptop, aplikasi email di HP. Mulai tahap 3, tombol ini butuh akun |
| M5 | Login dan simpan | 2 | Mahasiswa masuk atau daftar di halaman yang sama dengan akun Google atau email. Lewat email, tautan masuk dikirim dan berlaku 15 menit, tanpa kata sandi. Akun dibuat otomatis saat pertama kali masuk, dan lowongan yang disimpan muncul di halaman Tersimpan dari perangkat mana pun |
| M6 | Lapor lowongan | 1 | Siapa pun bisa melaporkan lowongan yang bermasalah, dengan alasan: meminta uang, mencurigakan atau penipuan, infonya salah atau tidak sesuai, sudah tutup, atau alasan lain |
| M7 | Alert email | 2 | Pengguna menerima email saat ada lowongan baru yang sesuai saringannya |
| M8 | Status lamaran | 3 | Pengguna bisa mengubah status setiap lamaran, menambah catatan, dan melihat tanggal setiap perubahan |
| M10 | Ringkasan lamaran | 3 | Pengguna melihat jumlah lamaran di setiap status, mana yang lama tanpa kabar, dan aktivitas hariannya |
| M11 | Profil | 4 | Pengguna bisa mengisi keahlian, pendidikan, dan pengalamannya sendiri |
| M12 | Scan CV | 4 | Profil terisi dari CV berbentuk PDF, dan baru tersimpan setelah pengguna memeriksanya |
| M13 | Paling cocok | 4 | Lowongan bisa diurutkan dari yang paling banyak cocok dengan keahlian di profil |
| M14 | Pembuat CV | 5 | Satu CV umum untuk semua lamaran terisi dari profil dan bisa diunduh sebagai PDF |
| M15 | Cover letter | 5 | Kerangka surat terisi dari profil dan lowongan, lalu bisa diubah dan diunduh |
| M16 | Terjemahan lowongan | 1 | Lowongan berbahasa Inggris tampil dalam bahasa Indonesia, dengan tombol untuk melihat teks aslinya |

### Kartu lowongan

Setiap kartu cukup lengkap untuk memutuskan apakah lowongannya perlu dibuka.

| Bagian kartu | Isi |
| --- | --- |
| Atas | Logo perusahaan, posisi, nama perusahaan, dan ikon simpan (mulai tahap 2) |
| Lokasi | Kota dan mode kerja, misalnya “Bandung (WFH Indonesia)”. Kalau WFH tanpa kota, tertulis “Dari rumah” |
| Periode dan bayaran | Lama magang dan bayaran per bulan. Tanpa angka, tertulis “3 bulan (Dibayar)”. Mata uang asing ditulis apa adanya |
| Keahlian | Dua atau tiga keahlian, sisanya “+2 lagi”. Yang dimiliki pengguna diberi warna mulai tahap 4 |
| Bawah | Waktu tayang di kiri. Di kanan “Baru”, “Tutup 3 hari lagi”, atau tanggal tutupnya. Yang tutup dalam 7 hari selalu didahulukan, lalu “Baru” untuk yang tayang paling lama 2 hari, lalu tanggal tutup (usulan) |

### Filter Posisi

Pilihannya kelompok besar, bukan nama jabatan: Software Engineer (termasuk frontend, backend, fullstack, dan web), Mobile, Game, AI/ML, Data, DevOps/Cloud, Cyber Security, UI/UX, QA, IT Support, dan Product. Pengguna bisa memilih lebih dari satu, dan yang lebih khusus dicari lewat kolom cari. Lowongan IT yang tidak cocok dengan satu pun tetap tampil selama saringan ini tidak dipakai. Daftar yang sama dipakai untuk alert.

Satu lowongan bisa terbuka untuk mahasiswa aktif, fresh graduate, atau keduanya, dan yang untuk keduanya muncul di kedua pilihan. Web membacanya dari isi lowongan, lalu admin bisa mengubahnya. Yang tidak menulisnya dikosongkan, dan tidak ikut muncul saat saringan Peserta dipakai.

Di semua saringan, pilihan yang sedang tidak punya lowongan disembunyikan, dan muncul lagi sendiri saat lowongannya ada. Pilihan yang sedang dipakai tetap terlihat supaya bisa dimatikan. Alert dibuat untuk lowongan yang akan datang, jadi setelah menekan “Ubah saringan” di formulir alert, semua pilihan tampil.

### Filter Kota

Daftarnya hanya berisi kota yang sedang punya lowongan, diurutkan dari yang terbanyak. Jakarta, Bogor, Depok, Tangerang, dan Bekasi digabung menjadi Jabodetabek. Kalau kotanya lebih dari 8, ada kolom cari di dalam daftarnya. Lowongan WFH yang menyebut kota ikut masuk ke kota itu. Yang tidak menyebut kota tertulis “Dari rumah” dan hanya disaring lewat Mode kerja.

### Sakelar “Tanpa LinkedIn”

Kalau dinyalakan, hanya lowongan yang dilamar lewat LinkedIn yang disembunyikan. Yang dilamar lewat web perusahaan, formulir, email, atau aplikasi loker lain tetap tampil.

### Alert email

- Alert dibuat dari saringan yang sedang dipakai, lewat tombol “Buat alert”.
- Satu akun punya satu alert. Yang dimatikan tetap dihitung, yang dihapus tidak. Kalau sudah punya, “Buat alert” menawarkan untuk mengganti alert lamanya dengan saringan yang sedang dipakai. Alert lamanya tetap ada sampai penggantinya tersimpan.
- Isinya satu rangkuman per hari, dikirim hanya kalau ada lowongan baru yang cocok.
- Setiap email punya tautan untuk mematikan alert. Pengaturannya ada di menu Pengaturan.

### Lamaran saya

Halaman ini khusus untuk lowongan yang sudah dilamar. Lowongan yang baru disimpan ada di halaman Tersimpan, lalu pindah ke sini setelah ditandai sudah melamar. Statusnya Sudah melamar, Interview, Offer, dan Ditolak. Di dalam Interview, pengguna bisa memilih tahapnya: Tes online atau Interview 1 sampai Interview 5. Pengguna mengaturnya sendiri dan boleh melompati tahap, karena proses tiap perusahaan berbeda.

- Saat pengguna kembali dari halaman apply, web bertanya “Sudah melamar?”. Web tidak bisa mengetahuinya sendiri, karena lamaran dikirim di situs lain. Tombol yang sama ada di halaman detail. Setelah ditandai, tombol itu diganti label “Sudah melamar”, yang sama untuk semua status. “Lamar sekarang” tidak berubah. Status dan penghapusannya hanya diatur di Lamaran saya.
- Lowongan yang sudah tutup tetap ada di sini, walaupun hilang dari daftar umum. Pengguna yang sudah melamar juga tetap bisa membuka halaman detailnya, dengan label “Sudah tutup”, supaya bisa dibaca lagi sebelum interview.
- Ringkasan berbentuk diagram alur. Dari dilamar, alurnya bercabang ke interview, ditolak, atau belum ada kabar, lalu dari interview ke offer atau masih berjalan. Di atasnya ada jumlah yang dibalas dan rata-rata lama dibalas. Hasilnya ditulis sebagai jumlah, misalnya “5 dari 12 dibalas”.
- Dibalas berarti statusnya sudah berubah menjadi Interview, Offer, atau Ditolak.
- Lamaran tanpa kabar selama 14 hari (usulan) diberi tanda supaya pengguna tahu kapan perlu bertanya.

Lamaran tampil sebagai papan dengan kolom Sudah melamar, Interview, Offer, dan Ditolak. Kartu pindah kolom dengan digeser, juga lewat keyboard. Pilihan di bawah kartunya berisi catatan dan hapus lamaran, ditambah tahap interview untuk kartu di kolom Interview. Catatan ditulis langsung di kartu, dan mengeklik judulnya membuka lowongan aslinya. Tanggal di bawah kartu adalah tanggal status terakhir, jadi kartu yang sudah pindah dari kolom Sudah melamar juga menampilkan tanggal melamarnya. Tinggi papan tetap dan setiap kolom digulir sendiri, dengan lamaran yang mendesak di atas.

Di bawah papan ada aktivitas harian selama satu tahun kalender, satu kotak per hari seperti di GitHub, dari 1 Januari sampai 31 Desember menurut WIB. Awalnya yang tampil tahun berjalan. Tahun lain yang punya aktivitas bisa dipilih lewat dropdown di kanan atas kartu, dan dropdown itu tidak tampil kalau pilihannya hanya satu. Mengganti tahun menutup rincian yang terbuka dan tidak mengubah papan atau diagram perjalanan. Hari yang belum terjadi tampil sebagai kotak bergaris tanpa isi dan tidak bisa diklik. Yang dihitung adalah menyimpan lowongan, melamar, dan mengubah status. Makin banyak aktivitasnya, makin gelap kotaknya. Kotaknya selalu memenuhi lebar kartu. Di layar sempit, kotaknya digeser di dalam kartu. Tahun berjalan dimulai dari minggu ini, dan tahun lama dimulai dari Desember. Saat diarahkan mouse, kotak menampilkan jumlah aktivitas dan tanggalnya. Saat diklik, rincian hari itu muncul di bawahnya: lowongan yang disimpan, yang dilamar, dan status yang berubah.

### Profil dan kecocokan

- Lowongan yang kurang cocok tetap terlihat, hanya urutannya di bawah.
- “Paling cocok” hanya memakai keahlian. Posisi tetap bisa dipilih di saringan dan alert, tetapi tidak ditanyakan di Profil.
- Profil terbagi dua: “Untuk mencocokkan lowongan” (keahlian) dan “Isi CV”.
- Keahlian yang sama digabung menjadi satu nama, misalnya Vue 3 menjadi Vue.js dan Microsoft Azure menjadi Azure. Bahasa seperti Bahasa Indonesia masuk ke Bahasa, bukan Keahlian.
- “Ubah” membuka formulir di sisi kanan.
- Waktu diisi sebagai bulan, Mulai dan Selesai, dan keduanya boleh kosong di semua bagian. Yang ditolak hanya bulan selesai yang lebih awal dari bulan mulai. Kalau hanya satu bulan yang diisi, yang tampil bulan itu saja. Kalau kosong, tanggalnya tidak ditampilkan.
- Kalau “Saya masih di sini” dicentang, Selesai terkunci menjadi “Sekarang” dan tanggalnya ditulis “sejak”. Scan CV mencentangnya hanya kalau CV menulis “Sekarang”, “Present”, atau sejenisnya.
- Penjelasan ditulis sebagai poin. Tombol Enter membuat poin baru, dan Enter atau Backspace di poin kosong menghapusnya. Teks yang ditempel dari tempat lain dipecah per baris, dan poin kosong tidak disimpan.
- Scan CV membaca teks PDF tanpa AI, dari judul bagiannya dalam bahasa Indonesia atau Inggris dan dari letak tulisannya, satu atau dua kolom. Yang diambil sama dengan isi profil: keahlian, ringkasan, pendidikan, pengalaman kerja, proyek, organisasi, dan bahasa, termasuk poin penjelasannya. Judul yang artinya sama masuk ke bagian yang sudah ada, misalnya “Work Experience” dan “Pengalaman Magang” ke Pengalaman kerja. Judul lain, misalnya Sertifikasi, Prestasi, Relawan, Publikasi, atau Hobi, menjadi bagian buatan sendiri dengan judul aslinya. Bagian yang berisi data orang lain atau data diri tidak diambil: referensi, rekomendasi, testimoni, keluarga, orang tua, kontak darurat, identitas, dan status. Isinya hanya ditampilkan di “Belum jelas masuk bagian mana”. CV berbentuk gambar tidak terbaca, jadi isi manual selalu tersedia.
- Hasil scan ditampilkan dulu, satu baris per isi beserta jumlah poin penjelasannya, dengan “Ubah” dan ikon hapus. Bagian yang tidak ditemukan disebutkan. Judul yang isinya tidak terbaca juga disebutkan. Teks yang tidak jelas masuk bagian mana tidak ditebak: teksnya ditampilkan di “Belum jelas masuk bagian mana” dan tidak ikut disimpan. Bulan yang tidak tertulis dibiarkan kosong. Kalau CV hanya menulis tahunnya, tahun itu disebutkan supaya pengguna bisa mengisi bulannya. Kota juga boleh kosong.
- Hasil scan ditambahkan ke profil tanpa menimpa isi yang sudah ada, dan yang sama tidak ditambahkan dua kali. Yang tidak ditambahkan disebutkan namanya setelah disimpan, kecuali keahlian. Dua isi bernama sama di satu CV tetap disimpan dua-duanya. Kalau ringkasan sudah diisi, ringkasan dari CV tidak dipakai. Nomor HP, email, dan alamat di CV tidak ikut disimpan.

### Dokumen

Ditunda sampai ada pengguna. Aturan di bawah disimpan untuk nanti. Profil tidak lagi menyimpan kontak, jadi tempat mengisi kontak untuk CV diputuskan saat tahap ini dimulai.

- CV memakai satu template LaTeX berukuran A4: satu kolom, tanpa foto, dan teksnya bisa disalin. Bagian awalnya ringkasan, pendidikan, pengalaman kerja, proyek, organisasi, serta bahasa dan keahlian. Bagian yang kosong tidak dicetak. Hasilnya bisa diunduh sebagai PDF atau file .tex.
- Pengguna bisa menambah bagian sendiri, dari pilihan Prestasi, Sertifikat, Pelatihan, Relawan, dan Publikasi, atau dengan nama buatannya. Isinya judul, penyelenggara, waktu, dan penjelasan, dan hanya judul yang wajib. Bagian baru muncul paling bawah di CV dan Profil, tepat di atas tombol “Tambah bagian”, lalu bisa digeser.
- Urutan bagian diubah dengan menggeser barisnya, kecuali kontak yang selalu paling atas. Pada keyboard, urutannya diubah dengan tombol panah.
- Semua bagian bisa dihapus dari CV, kecuali kontak. Isinya tetap ada di Profil dengan label “Tidak tampil di CV”, dan bisa ditampilkan lagi lewat “Tambah bagian” atau tautan “Tampilkan”. Untuk menghapus isinya sekalian, pengguna memakai ikon hapus di Profil atau tombol hapus di formulir ubah. Isi yang dihapus di Profil ikut hilang dari CV.
- Nama Inggris untuk bagian buatan sendiri boleh kosong. Kalau kosong, CV bahasa Inggris memakai nama aslinya.
- CV-nya satu dan umum, tidak dibuat per perusahaan. Judul bagian dan tanggalnya bisa bahasa Indonesia atau Inggris, tetapi isinya tidak diterjemahkan otomatis.
- Cover letter dibuat per lowongan, tanpa AI di versi 1, dan mengikuti panduan [MIT](https://capd.mit.edu/resources/how-to-write-an-effective-cover-letter/) dan [Oxford](https://www.ox.ac.uk/careers/careers-guidance/job-search-and-applications/writing-applications/cover-letters): satu halaman, khusus untuk satu perusahaan, dan tidak mengulang CV.
- Suratnya empat paragraf: pembuka, kenapa perusahaan ini, kenapa saya cocok, dan penutup. Pembuka dan penutup terisi dari profil dan lowongan. Semester dihitung dari bulan mulai kuliah dan bisa diubah. Dua paragraf tengah ditulis pengguna, dan bisa dimulai dari isi profil.
- Kalau nama penerima kosong, sapaannya “Kepada Tim Rekrutmen” diikuti nama perusahaan, atau “Dear Hiring Manager”. Bahasa surat bisa Indonesia atau Inggris. Bagian yang ditulis pengguna tidak diterjemahkan.
- Sebelum diunduh, web mengecek tiga hal: muat satu halaman, menyebut nama perusahaan di bagian yang ditulis pengguna, dan menyebut keahlian yang diminta. Kalau ada yang belum, muncul saran, tetapi suratnya tetap bisa diunduh.
- Hasilnya PDF, file .tex, atau teks yang disalin, dengan template LaTeX yang seragam dengan CV. Suratnya rata kiri: nama, kota, dan kontak di atas, lalu tanggal, sapaan, empat paragraf, salam, dan nama. Alamat penerima dan judul tidak dipakai. Teks yang disalin dimulai dari sapaan. “Pilih lowongan” dan “Buat surat baru” membuka panel yang sama: kolom cari, lalu lowongan tersimpan dan yang sudah dilamar, atau lowongan terbaru kalau keduanya kosong. Setelah dipilih, suratnya langsung dibuat. Tombol unduh dan salin baru aktif setelah dua bagian yang ditulis pengguna terisi. Kalau data pendidikan di profil belum ada, bagian pembuka meminta pengguna melengkapinya.

### Bahasa

- Semua halaman dan email berbahasa Indonesia, tanpa pilihan bahasa. Yang bisa dibuat dalam bahasa Indonesia atau Inggris hanya CV dan cover letter.
- Lowongan yang aslinya berbahasa Inggris diterjemahkan otomatis sekali saat masuk, diperiksa admin bersama lowongannya, lalu disimpan. Halamannya memberi keterangan “Diterjemahkan dari bahasa Inggris” dan tombol “Lihat teks asli”. Nama posisi, perusahaan, dan keahlian tidak diterjemahkan.
- Lowongan yang aslinya sudah berbahasa Indonesia tidak diterjemahkan, dan keterangan serta tombol itu tidak muncul.

### Admin

Semua fitur admin masuk tahap 1. Karena login mahasiswa baru ada di tahap 2, tahap 1 memakai login khusus admin untuk satu akun pemilik web.

| Kode | Fitur | Selesai kalau |
| --- | --- | --- |
| D1 | Antrean pemeriksaan | Semua lowongan baru masuk ke sini sebelum tampil |
| D2 | Setujui, ubah, tolak | Penolakan selalu punya alasan |
| D3 | Tambah manual | Admin bisa memasukkan lowongan dari halaman karier resmi atau aplikasi loker, beserta tempat melamarnya: web perusahaan, aplikasi loker, formulir, atau email. Tautan formulir serta alamat dan subjek email selalu diisi admin, tidak dicari worker atau AI. Lowongan yang ditambah manual juga masuk antrean dulu |
| D4 | Laporan masuk | Laporan punya halaman sendiri dan dikumpulkan per lowongan. Lowongannya tetap tampil sampai admin memilih menyembunyikan, menghapus, atau mengabaikan laporannya |
| D5 | Daftar perusahaan pantauan | Perusahaan masuk otomatis setelah lowongan pertamanya disetujui, atau ditambahkan admin. Yang tersimpan nama, halaman karier, cara pengambilan, dan kapan terakhir dicek |
| D6 | Posisi dan keahlian lowongan | Setiap lowongan punya kelompok posisi (kalau ada yang cocok) dan daftar keahlian sebelum disetujui, karena dipakai di filter, kartu, dan pencocokan profil. Keduanya diisi AI dari isi lowongan aslinya, termasuk dari LinkedIn. Admin boleh mengubahnya, tetapi tidak wajib mengisi |
| D7 | Logo dan penjelasan perusahaan | Logo dan penjelasan dua atau tiga kalimat diisi sekali per perusahaan, lalu dipakai di semua lowongannya. Penjelasannya ditulis admin dari situs resmi perusahaan. Logonya diambil otomatis dari situs itu, dan admin bisa menggantinya |
| D8 | Lowongan yang sudah tampil | Admin bisa mengubah isinya tanpa menariknya, dengan alamat yang tetap sama. Admin juga bisa menariknya dari web, lalu menampilkannya lagi |
| D9 | Jumlah pengguna | Admin melihat jumlah akun, dibagi menurut cara daftarnya (Google atau email) dan tanggalnya. Halamannya hanya berisi angka, tanpa nama dan email pengguna |

### Pengambilan otomatis (scraping)

Web mengambil lowongan sekali sehari, membuang yang dobel, lalu memasukkannya ke antrean admin. Sumbernya dibatasi pada yang mengizinkan, kecuali LinkedIn yang dipakai atas keputusan pemilik:

| Sumber | Versi 1 | Alasan |
| --- | --- | --- |
| Greenhouse, Lever, Ashby | Ya | Menyediakan API lowongan publik. Dibuat hanya kalau ada perusahaan pantauan yang memakainya |
| Halaman karier perusahaan | Ya, sumber utama isi lowongan | Dibaca otomatis kalau robots.txt dan syarat situsnya tidak melarang, atau perusahaannya memberi izin. Sisanya dicek manual |
| Pencarian web | Ya, untuk menemukan perusahaan baru | Lewat Brave Search API, gratis sekitar 1.000 pencarian per bulan. Hasil dari aplikasi loker dilewati |
| Glints | Tidak | [Syaratnya](https://glints.com/id/about/terms) mewajibkan izin tertulis untuk scraping |
| LinkedIn | Ya, untuk menemukan lowongan | [Melarang](https://www.linkedin.com/help/linkedin/answer/a1341387) bot dan scraping. Pemilik memutuskan memakainya lewat Apify setelah uji coba, dan bisa dimatikan kapan saja |
| JobStreet | Tidak | Syarat situsnya (id.jobstreet.com/id/terms) melarang bot dan scraping |
| Indeed | Tidak | Syarat situsnya (id.indeed.com/legal) mewajibkan izin tertulis untuk bot |
| Instagram | Lewat API resmi, setelah web dasarnya jadi | Scraping dilarang tanpa izin. Postingan akun bisnis dan kreator diambil lewat Business Discovery, API dari Instagram |

Isi awalnya tidak bisa mengandalkan scraping saja. Dalam [satu daftar publik](https://github.com/CO0Oper/Internships-jobs) berisi 2.976 magang dari Greenhouse dan Ashby, hanya 3 yang lokasinya Indonesia. Karena itu sumber utamanya halaman karier perusahaan IT di Indonesia. Web mencari perusahaannya sendiri dan membaca halaman kariernya setiap hari. Admin hanya memeriksa dan menyetujui, dan boleh menambahkan perusahaan sendiri.

Cara web menemukan perusahaan baru:

- Setiap hari web menjalankan paling banyak 30 pencarian, termasuk mencari halaman resmi untuk temuan LinkedIn. Sisanya dipakai mencari perusahaan baru, misalnya “magang backend developer Bandung”, bergantian menurut kelompok posisi dan kota.
- Aplikasi loker dan media sosial dilewati. Yang dibuka hanya situs perusahaan, setelah robots.txt-nya dicek.
- Kalau halaman syarat situsnya menyebut larangan bot atau scraping, isinya tidak diambil dan perusahaannya ditandai “Manual, situs melarang bot”.
- Lowongan dari perusahaan yang belum dikenal diberi tanda “Perusahaan baru”, supaya admin memastikan perusahaannya asli.
- Setelah lowongan pertamanya disetujui, perusahaannya otomatis masuk daftar pantauan. Kalau ditolak karena situsnya mencurigakan, situs itu tidak dibuka lagi.

Cara web membaca halaman karier:

- Data lowongan yang sudah disediakan situsnya untuk Google (JobPosting) dipakai lebih dulu, karena isinya rapi: posisi, kota, tanggal tutup, dan kadang bayaran.
- Kalau tidak ada, web mencari tautan yang berisi kata seperti “magang”, “intern”, atau “internship”, lalu membaca isinya.
- Hanya lowongan yang belum pernah terlihat yang masuk antrean. Kolomnya terisi sebisanya, dan yang tetap kosong tidak wajib diisi admin. Yang jelas bukan IT, unpaid, atau memungut biaya langsung dibuang. Begitu juga yang tanpa tanggal tutup dan sudah tayang lebih dari 90 hari (usulan).
- Alamat web tidak dipakai sebagai nama perusahaan. Kalau halamannya tidak menulis nama, namanya dicari di situs utamanya. Nama layanan karier bersama, seperti Lever, tidak dipakai. Nama halaman yang menautkannya tidak dipakai untuk lowongan di situs lain. Kalau tetap tidak ketemu, lowongannya dilewati dan jumlahnya tertulis di log harian worker. Kalau AI atau situsnya sedang bermasalah, lowongannya dicoba lagi nanti.
- Kode seperti “(A02279)” dan kota yang sudah tertulis di kartu dibuang dari judul.
- Lowongan yang hilang dari halaman aslinya masuk antrean sebagai “mungkin sudah tutup”.
- Kalau satu halaman gagal dibaca tiga hari berturut-turut, perusahaannya diubah menjadi “Manual, tidak terbaca” dan admin diberi tahu lewat email.
- Waktu “Tayang” dan tanda “Baru” memakai tanggal di halaman aslinya, bukan tanggal masuk ke web ini.
- Sebelum web diumumkan, pengisian awal dijalankan sekali: lowongan LinkedIn dari 30 hari terakhir, paling banyak 1.000, dan paling banyak 100 pencarian Brave. Jatahnya dipakai dulu untuk situs resmi dan logo dari lowongan yang lolos saringan, lalu sisanya untuk perusahaan baru. Hasilnya tetap masuk antrean. Jadwal harian baru menyala setelah web diumumkan.

Cara web memakai petunjuk dari LinkedIn:

- Sekali sehari web meminta lowongan magang IT di Indonesia yang tayang dalam 7 hari terakhir lewat Apify, paling banyak 100.
- AI membaca isinya sekali untuk mengambil data: posisi, kota, mode kerja, lama magang, bayaran, dan keahlian. Yang bukan IT, unpaid, atau memungut biaya langsung dibuang. Isi aslinya dan nama perekrut tidak disimpan.
- Kalau lamarannya lewat situs perusahaan, web mencari halaman resminya. Kalau ketemu, halaman itulah yang dibaca dan masuk antrean, lalu perusahaannya ikut dipantau setelah disetujui.
- Kalau tidak ketemu, lowongannya masuk antrean dengan tanda “Hanya di LinkedIn”. Tombol setujunya aktif setelah admin membuka halamannya dan mencentang bahwa magangnya benar-benar dibayar. Yang tampil hanya datanya, ditambah penjelasan yang ditulis sendiri oleh admin.
- Web tetap berjalan normal kalau sumber ini dimatikan atau rusak.

AI dipakai hanya di belakang layar, untuk membaca lowongan sebelum masuk antrean:

- AI mengisi posisi, kota, mode kerja, lama magang, bayaran, tanggal tutup, syarat, dan keahlian, lalu menerjemahkan penjelasannya ke bahasa Indonesia kalau aslinya berbahasa Inggris. Keahlian diambil dari tugas dan syaratnya, sekitar 3 sampai 8, termasuk alat, metode kerja, dan bahasa asing. Contohnya Manual testing, Pelacakan bug, dan Bahasa Jepang.
- AI hanya mengisi yang tertulis di halaman aslinya. Yang tidak tertulis dikosongkan. Bayaran dan tanggal tutup selalu disertai kutipan kalimat aslinya untuk diperiksa admin.
- Aturan A1 dan A4 tetap dicek dengan pencarian kata, bukan hanya oleh AI. Kata yang artinya peserta menerima uang, misalnya “internship fee” atau “uang saku”, tidak dianggap memungut biaya. Aturan A3 lolos kalau ada kalimat yang menyebut dibayar, walaupun tanpa angka. Hasil AI tidak pernah tampil tanpa persetujuan admin.
- Modelnya claude-haiku-5-5 lewat SumoPod AI. Untuk 100 temuan LinkedIn dan 30 halaman resmi per hari, perkiraannya sekitar US$2,2 per bulan. Batasnya US$3 per bulan (usulan).
- Kalau batasnya tercapai atau layanannya gagal, kolomnya diisi dengan aturan biasa dan penjelasannya tampil dalam bahasa asli.
- Yang dikirim hanya isi lowongan yang memang publik, tanpa data pengguna.

Instagram dan web kampus boleh dipakai admin sebagai petunjuk tambahan, dicari manual tanpa bot. Admin lalu membuka halaman apply perusahaannya, memastikan lowongannya masih buka, dan menulis ringkasannya sendiri.

Selain dari LinkedIn, lowongan yang hanya ada di aplikasi loker dimasukkan manual, jumlahnya sedikit, dan selalu menautkan halaman aslinya. Syarat Glints juga membatasi penyalinan isi situsnya, jadi web perusahaan tetap menjadi sumber utama.

### Belum masuk versi 1

- Akun perusahaan dan formulir pasang magang, menunggu pengunjungnya ada
- Pembayaran dan langganan
- Melamar langsung di dalam web
- Cover letter dengan AI. Idenya “Bantu rapikan”, yaitu AI hanya merapikan tulisan pengguna tanpa menambah fakta. Ditunda, desainnya disimpan di Figma pada halaman Ditunda
- Statistik lama perusahaan membalas, dari data gabungan pengguna yang anonim dan sudah diizinkan
- Aplikasi HP
- Mencatat lamaran yang dikirim di luar web ini

## Alur dan halaman

*Diagram: Tidak ada lowongan yang tampil tanpa disetujui admin (alur lowongan dari dua sumber sampai hilang dari daftar)*

Pengambilan otomatis · dari sumber yang mengizinkan\
Input admin · dari halaman karier resmi\
Cek aturan dan data dobel · dibayar, tanpa biaya, belum tutup\
Admin setuju?\
Ditolak · dengan alasan\
Tampil di daftar · bisa dibaca tanpa login\
Hilang dari daftar · setelah tanggal tutup lewat\
tidak\
ya

Kedua sumber melewati pemeriksaan yang sama, jadi aturannya cukup dijaga di satu tempat.

Pada desktop, menunya di kiri dan dikelompokkan: Magang (Lowongan, Tersimpan, Lamaran saya) dan Akun (Profil, Pengaturan). Dokumen (CV, Cover letter) baru ditambahkan di tahap 5. Di paling bawah menu ada foto, nama, dan email pengguna, atau tombol “Masuk atau daftar” kalau belum login. Fotonya dari akun Google, dan diganti inisial kalau tidak ada. Akun Google memakai nama dari Google. Akun lewat email boleh melewati halaman isi nama: selama namanya kosong, yang tampil adalah bagian email sebelum “@”, tanpa disimpan. Nama bisa diisi dan diubah kapan saja di Pengaturan. Pada HP, menunya di bawah layar: Lowongan, Lamaran saya, dan Profil. Letak Tersimpan dan Pengaturan di HP ditentukan saat layar HP digambar. Lowongan selalu menjadi halaman pertama dan tidak meminta login. Menu lain tetap bisa dibuka, tetapi isinya penjelasan singkat dan tombol “Masuk atau daftar”.

Menu kiri tidak tampil di halaman masuk, cek email, isi nama akun baru, dan error saat masuk. Bagian atasnya hanya nama MagangJelas dan tautan “Kembali ke lowongan”. Halaman 500, 503, dan internet terputus juga tanpa menu, tetapi memakai tombolnya sendiri.

### Yang butuh akun

Pengunjung yang belum masuk bisa membaca semua lowongan tanpa ada bagian yang diblur. Kotak masuk baru muncul di atas halaman saat ia menekan tombol yang butuh akun, dan bisa ditutup.

| Tindakan | Tanpa akun | Setelah masuk |
| --- | --- | --- |
| Mencari, menyaring, dan membaca lowongan | Bisa | Tidak ada perubahan |
| Melaporkan lowongan | Bisa | Tidak ada perubahan |
| Lamar sekarang | Muncul kotak masuk | Kembali ke lowongan yang sama dan bisa langsung melamar |
| Simpan lowongan | Muncul kotak masuk | Lowongannya langsung tersimpan |
| Tandai sudah melamar | Muncul kotak masuk | Lamarannya langsung masuk papan |
| Buat alert | Muncul kotak masuk | Kembali ke formulir alert dengan saringan yang sama |
| Membuka Tersimpan, Lamaran saya, CV, Cover letter, Profil, atau Pengaturan | Penjelasan singkat dan tombol “Masuk atau daftar” | Halamannya terbuka |

Pembatasan ini diperiksa di server, bukan hanya disembunyikan di tampilan. Di tahap 1 dan 2, “Lamar sekarang” langsung membuka halaman perusahaan tanpa akun. Mulai tahap 3 tombolnya butuh akun, karena lamarannya sudah bisa dipantau di Lamaran saya.

| Halaman | Letak | Perlu login | Tahap |
| --- | --- | --- | --- |
| Daftar dan detail lowongan | Lowongan | Tidak | 1 |
| Aturan lowongan dan kebijakan privasi | Bagian bawah halaman | Tidak | 1 |
| Antrean pemeriksaan, laporan, perusahaan pantauan, dan jumlah pengguna | Halaman admin terpisah | Ya | 1 |
| Masuk | Muncul saat dibutuhkan | Tidak | 2 |
| Lowongan yang disimpan | Tersimpan | Ya | 2 |
| Alert, ubah nama, keluar, dan hapus akun | Pengaturan | Ya | 2 |
| Status lamaran dan ringkasan | Lamaran saya | Ya | 3 |
| Keahlian, pendidikan, pengalaman, dan scan CV | Profil | Ya | 4 |
| CV | Dokumen | Ya | 5 |
| Cover letter | Dokumen | Ya | 5 |

### Akun baru yang masih kosong

Setiap halaman kosong menyebut langkah pertama dan punya tombol ke sana.

| Halaman | Yang tampil |
| --- | --- |
| Lowongan | Urut dari yang terbaru, dengan ajakan mengisi keahlian yang bisa ditutup |
| Lowongan tanpa hasil | Tombol “Reset semua” dan “Buat alert” |
| Tersimpan | Cara memakai ikon simpan dan tombol “Lihat lowongan” |
| Lamaran saya | Papan dan kotak aktivitas kosong. Diagram perjalanan muncul setelah lamaran pertama |
| CV | Tiap bagian ditandai “Belum diisi”, dengan tombol “Isi profil” dan “Isi dari CV lama”. Unduh belum tampil |
| Cover letter | Tombol “Pilih lowongan” |
| Profil | Tiap bagian ditandai “Belum diisi” |
| Pengaturan | Cara membuat alert pertama |

### Halaman error

Pesannya menyebut apa yang terjadi dan apa yang bisa dilakukan, tanpa istilah teknis.

| Keadaan | Kode | Yang tampil |
| --- | --- | --- |
| Alamat salah atau halaman dihapus | 404 | Tombol “Lihat lowongan” |
| Lowongan sudah tutup | 410 | Nama posisi, tanggal tutup, dan lowongan lain yang masih buka |
| Kesalahan di server | 500 | Tombol “Muat ulang” |
| Perbaikan atau server tidak menjawab | 502, 503, 504 | Mencoba lagi sendiri setiap 30 detik |
| Internet pengguna terputus | Tidak ada | Tombol “Coba lagi” |
| Tautan masuk sudah dipakai atau lewat 15 menit | Tidak ada | Tombol “Kirim tautan baru” dan “Ganti email” |
| Sesi login habis | 401 | Tombol “Masuk” |
| Terlalu banyak percobaan masuk | 429 | Jeda 15 menit, lowongan tetap bisa dibaca |
| Terlalu banyak laporan (5), alert (20), atau CV (20) dari satu jaringan dalam satu jam | 429 | Pesan di formulirnya, isiannya tidak hilang |
| Daftar lowongan gagal dimuat | Tidak ada | Pesan di tempat daftar, saringan tidak hilang |
| Gagal menyimpan | Tidak ada | Pesan kecil di bawah layar dengan “Coba lagi” |

Halaman admin dan dokumen milik orang lain juga menampilkan 404, supaya keberadaannya tidak ketahuan. Halaman 502, 503, dan 504 tidak boleh bergantung pada aplikasi Next.js, karena harus tetap tampil saat aplikasinya mati. Halaman internet terputus hanya muncul kalau web sudah pernah dibuka di perangkat itu. Kalau belum, yang tampil halaman bawaan browser.

### Urungkan setelah menghapus

Setiap kali pengguna menghapus sesuatu, pesan dengan tombol “Urungkan” dan hitungan mundur 10 detik muncul di bagian bawah layar, sekitar 100 px dari tepi supaya tidak menutupi tautan kaki halaman. Karena itu, menghapus tidak perlu konfirmasi dulu.

| Yang dihapus | Tombol hapusnya | Kalau diurungkan |
| --- | --- | --- |
| Lamaran | “Hapus lamaran” di pilihan status kartu | Kembali ke kolom semula, lengkap dengan catatan dan tanggalnya |
| Lowongan tersimpan | Ikon simpan di halaman Tersimpan | Kembali ke daftar |
| Cover letter | “Hapus surat ini” | Isinya kembali utuh |
| Isi profil | Ikon hapus di Profil, atau tombol hapus di formulir ubah | Kembali ke profil dan CV |
| Keahlian | Tanda silang di tiap pilihannya | Kembali ke tempat semula |
| Bagian di CV | Ikon hapus di daftar isi CV | Tampil lagi di urutan semula |
| Bagian buatan sendiri | “Hapus bagian ini” di formulir ubah | Kembali ke urutan semula, lengkap dengan isinya |
| Alert email | Ikon hapus di Pengaturan | Kembali dengan status nyala atau mati yang sama |

- Hitungannya berhenti selama kursor atau fokus keyboard ada di pesan itu.
- Kalau menghapus beberapa kali, tiap hapusan punya pesan dan hitungannya sendiri.
- Datanya ditandai terhapus dulu di server, lalu dihapus permanen setelah waktunya habis. Menutup halaman tidak membatalkan penghapusan.
- Hapus akun tidak bisa diurungkan, jadi tetap memakai konfirmasi dengan mengetik “hapus”.

## Data

Data pribadi yang disimpan dibuat sesedikit mungkin, dan pengguna bisa menghapus akunnya sendiri.

File CV yang di-scan dihapus setelah dibaca, dan nomor HP serta alamat di dalamnya tidak ikut disimpan. Isi lamaran dan dokumen hanya bisa dilihat pemiliknya.

Pemakaian web dihitung dengan PostHog di Uni Eropa, tanpa cookie dan tanpa dihubungkan dengan akun. Yang dicatat hanya kejadian yang ditulis di halaman `/privasi`. Halaman admin, halaman masuk, dan akun admin tidak ikut.

| Data | Isi |
| --- | --- |
| Lowongan | Nama posisi, kelompok posisi, perusahaan, kota, mode kerja, peserta, lama magang, bayaran minimal dan maksimal, mata uang, periode bayaran, label bayaran, syarat, keahlian, tanggal tayang, tanggal tutup, sumber, tempat melamar, alamat dan subjek email lamaran, tautan asli, status tampil, terakhir dicek, bahasa asli, penjelasan dalam bahasa Indonesia, teks asli kalau diterjemahkan |
| Perusahaan | Nama, logo, penjelasan singkat, situs web, halaman karier, cara pengambilan, terakhir dicek |
| Akun | Nama, email, foto dari Google (kalau ada), peran (mahasiswa atau admin) |
| Tersimpan | Akun, lowongan, tanggal disimpan |
| Lamaran | Akun, lowongan, salinan data lowongannya, status, tahap interview, tanggal setiap perubahan, catatan |
| Alert | Akun, isi saringan, status aktif, terakhir dikirim |
| Profil | Keahlian, ringkasan, pendidikan, pengalaman kerja, proyek, organisasi, bahasa, dan bagian buatan sendiri. Di tahap 5 ditambah urutan bagian serta tampil atau tidaknya untuk CV |
| Dokumen | Akun, jenis (CV atau cover letter), isi, lowongan yang dituju (khusus cover letter), terakhir diubah |
| Laporan | Lowongan, alasan, waktu, status |

## Stack dan kebutuhan teknis

Web dibuat dengan Next.js, TypeScript, dan PostgreSQL, lalu dijalankan di VPS SumoPod yang sudah ada: Ubuntu, RAM 4 GB, penyimpanan 60 GB.

- **Build:** dijalankan di luar VPS. Aplikasi Next.js kosong memakai sekitar 500 MB saat build, dan 80 sampai 200 MB saat berjalan.
- **HP:** semua halaman nyaman dipakai di layar 360 piksel.
- **Google:** daftar dan detail lowongan dirender di server supaya bisa dibaca mesin pencari.
- **Keamanan:** HTTPS, batas percobaan login, dan perlindungan spam di formulir laporan.
- **Cadangan:** database dicadangkan setiap hari ke luar VPS, di Cloudflare R2, dan disimpan 30 hari (usulan).
- **Domain:** magangjelas.web.id, dibeli di DomaiNesia dan berlaku sampai 28 Desember 2027. DNS dan perlindungannya lewat Cloudflare paket gratis, sedangkan seluruh aplikasinya tetap di VPS.
- **Email:** alert dan login dikirim lewat Resend. Paket gratisnya memuat 100 email per hari dan 3.000 per bulan, lalu US$20 per bulan untuk 50.000 email. Email login selalu didahulukan. Di paket gratis, alert dibatasi 80 email per hari supaya jatah login tidak habis (usulan).
- **CV:** PDF dibuat dengan LaTeX di server. Karakter khusus dari isian pengguna diamankan dulu, perintah sistem dimatikan, dan setiap proses dibatasi waktunya.

## Desain

Warnanya memakai palet Batu: 776B5D, B0A695, EBE3D5, dan F3EEEA. Kotak kartu berwarna putih, dan teksnya cokelat sangat tua. Logonya huruf J putih yang berbentuk centang di kotak 776B5D, diikuti nama MagangJelas.

Drafnya ada di [file Figma MagangJelas](https://www.figma.com/design/JaJdVP2POYghJX4Z9OGVMG). Layar web untuk mahasiswa sudah memakai menu kiri dan mencakup Lowongan, Tersimpan, Lamaran saya, Dokumen, Profil, dan Pengaturan. Layar HP dilanjutkan setelah desain web disetujui. Layar admin mencakup Antrean, Laporan, Perusahaan pantauan, dan Tambah lowongan, dan hanya dibuat untuk layar komputer.

## Yang masih perlu diputuskan

- [ ] Perusahaan IT mana saja yang langsung dimasukkan sejak awal? (opsional, karena web juga mencari sendiri)
- [ ] Apakah target 100 pengunjung dalam 30 hari pas?
- [x] Domain: magangjelas.web.id
- [ ] Apakah 14 hari pas sebagai batas “belum ada kabar”?
- [ ] Apakah 30 hari pas sebagai lama penyimpanan cadangan? Selama itu data akun yang dihapus masih ada di cadangan
