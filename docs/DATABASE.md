# Database

Ini rancangan awal dari bagian "Data" di PRD. Nama tabel dan kolom boleh disesuaikan, tetapi aturannya tidak. Buat tabel saat tahapnya tiba.

## Aturan umum

- Waktu memakai `timestamptz`. Tanggal tutup dan bulan memakai `date`, karena tidak punya jam.
- Bayaran disimpan sebagai angka bulat dalam mata uang aslinya. Jangan memakai `float`.
- Setiap data milik pengguna punya `user_id`, dan setiap kueri menyaringnya.
- Yang bisa diurungkan punya `deleted_at`. Kueri biasa mengabaikan baris yang terisi. Worker menghapusnya permanen setelah waktu urungkan lewat.
- Perubahan skema selalu lewat migrasi, tidak pernah langsung di database.

## Tahap 1

### companies

`id`, `name`, `logo_path`, `description`, `website_url`, `careers_url`, `fetch_method` (`greenhouse`, `lever`, `ashby`, `careers_page`, `manual`), `manual_reason` (dilarang situs, tidak terbaca), `fetch_key`, `failed_days`, `last_failed_at`, `last_checked_at`, `status` (`new`, `watched`, `blocked`)

`logo_path` menunjuk file di penyimpanan kita sendiri. Jangan menautkan gambar langsung dari situs lain.

### logos

`path`, `content`. Gambar logo dari situs resmi atau unggahan admin, disimpan di sini supaya ikut cadangan database. `path` memuat hash isinya dan sama dengan `logo_path` di `companies`.

### jobs

| Kolom | Catatan |
| --- | --- |
| `id`, `slug` | Slug unik dan tidak berubah setelah tayang |
| `company_id`, `title` | Judul tidak diterjemahkan |
| `role_groups` | Daftar dari 11 kelompok di PRD, boleh kosong |
| `city`, `work_mode` | Mode: `wfo`, `hybrid`, `wfh_id`, `wfh_global`, `unknown`. Jabodetabek dihitung dari kota |
| `applicants` | Daftar dari `student` dan `fresh_graduate`. Kosong kalau tidak tertulis |
| `duration_min_months`, `duration_max_months` | Boleh kosong |
| `pay_min`, `pay_max`, `pay_currency`, `pay_period` | Angkanya boleh kosong. Tanpa angka, tampil "Dibayar" |
| `source_language` | `id` atau `en` |
| `description` | Tanggung jawab, syarat, dan nilai tambah yang tampil di halaman. Worker mengosongkannya untuk lowongan yang hanya ada di LinkedIn, dan admin boleh mengisinya sendiri |
| `description_original` | Teks asli bahasa Inggris. Terisi hanya kalau `description` hasil terjemahan, dan itulah yang memunculkan tombol "Lihat teks asli" |
| `skills` | Diisi AI, 3 sampai 8 nama keahlian. Penulisannya diseragamkan, tetapi yang tidak dikenal tetap disimpan |
| `source_name`, `source_url`, `source_job_id` | Selalu terisi. Pasangan nama sumber dan nomornya unik. Yang dibuang dicatat di `skipped_postings` |
| `apply_url`, `apply_via` | `company`, `job_board`, `email`, atau `form`. `apply_url` berisi tautan formulir kalau `form`, selain itu sama dengan `source_url`. Tautan formulir diisi admin, dan tidak ditimpa worker. Sakelar "Tanpa LinkedIn" hanya menyembunyikan `job_board` yang `source_name`-nya LinkedIn |
| `apply_email`, `apply_subject` | Wajib terisi kalau `apply_via` berisi `email`, selain itu kosong. Diisi admin, dan tidak ditimpa worker |
| `status` | `pending`, `published`, `rejected`, `hidden`, `removed` |
| `reject_reason` | Wajib kalau ditolak |
| `posted_at` | Tanggal tayang di sumber aslinya. Dipakai untuk "Tayang", "Baru", urutan terbaru, dan batas 90 hari. Kalau tidak diketahui, pakai `published_at` |
| `published_at`, `closes_at`, `last_checked_at` | `published_at` adalah waktu disetujui, dipakai alert email untuk menentukan lowongan baru. `last_checked_at` diperbarui setiap kali lowongannya masih terlihat di sumbernya |
| `verified_by_admin_at` | Wajib terisi sebelum lowongan "Hanya di LinkedIn" bisa disetujui. Tidak ikut diisi otomatis. Terisi juga saat admin memastikan lowongan yang hilang ternyata masih buka, lalu worker tidak menandainya lagi selama 7 hari |
| `evidence` | Kutipan asli untuk bayaran dan tanggal tutup (jsonb). Dari LinkedIn hanya angka dan tanggalnya. `mentionsFee` menandai halaman LinkedIn yang menyebut biaya, dan `mentionsPay` yang menyebut dibayar, karena isinya tidak disimpan. `isFeeUnclear` menandai jawaban AI yang tidak memastikan soal biaya |
| `missing_since` | Terisi kalau lowongannya hilang dari halaman aslinya |
| `found_via` | `careers_page`, `web_search`, atau `linkedin`. Kosong kalau ditambahkan admin |
| `needs_official_search` | Temuan LinkedIn yang belum kebagian jatah pencarian situs resminya. Dicari besok |

"Sudah tutup" tidak disimpan sebagai status, tetapi dihitung: `closes_at` sudah lewat menurut WIB, atau `closes_at` kosong dan `last_checked_at` lebih dari 30 hari. Buat satu fungsi untuk ini dan pakai di daftar, detail, peta situs, dan alert.

Status `published` hanya bisa diberikan lewat tindakan setuju oleh admin. Worker hanya boleh membuat baris `pending`. Menyetujui lowongan pertama mengubah perusahaannya dari `new` menjadi `watched` dalam transaksi yang sama.

### reports

`id`, `job_id`, `reason` (meminta uang, mencurigakan, info salah, sudah tutup, lainnya), `note`, `status` (baru, selesai), `created_at`, `resolved_at`

Jangan menyimpan alamat IP pelapor. Batas spam memakai hash yang berganti setiap hari.

### ai_usage

`job_id`, `input_tokens`, `output_tokens`, `cost_usd`, `is_initial_fill`, `created_at`. Dijumlahkan per bulan untuk batas biaya. Pengisian awal dijumlahkan sendiri lewat `is_initial_fill`. `job_id` kosong kalau lowongannya dibuang, karena biayanya tetap dihitung.

### skipped_postings

`source`, `reason`, `created_at`. Lowongan yang dibuang worker, supaya tidak dibaca AI lagi besok. `source` berisi alamat halamannya, atau `LinkedIn:` diikuti nomornya. `Logo:` diikuti nama perusahaan berarti logonya sudah dicari, jadi tidak dicari lagi. Isinya tidak disimpan.

### daily_usage

`day`, `service` (`web_search`, `linkedin`), `count`. Batas 30 pencarian web dan satu panggilan Apify per hari menurut WIB.

### Tabel login

Dibuat oleh Better Auth. Tambahkan `role` (`student`, `admin`) di tabel pengguna. `role` tidak boleh bisa diisi dari sisi pengguna.

### login_attempts

`network_hash`, `count`, `started_at`. Batas 5 permintaan tautan masuk per jaringan dan per email setiap 15 menit. Alamat IP dan emailnya tidak disimpan, hanya hash dengan kunci rahasia.

## Tahap 2

- **saved_jobs:** `user_id`, `job_id`, `created_at`, `deleted_at`. Unik per pengguna dan lowongan.
- **alerts:** `id` (acak, ikut di tautan berhenti di email), `user_id`, `name`, `filters` (jsonb, bentuknya sama dengan saringan di alamat halaman), `active`, `created_at`, `last_sent_at`, `deleted_at`. Mengganti alert memperbarui barisnya dan `created_at`, sedangkan `last_sent_at` tetap, supaya emailnya paling banyak satu per hari.
- **email_log:** `id`, `kind` (`login`, `alert`), `user_id`, `sent_at`, `status`. Dipakai untuk batas 80 alert per hari dan mencegah email dobel.

## Tahap 3

- **applications:** `id`, `user_id`, `job_id`, `job_snapshot` (jsonb), `status` (`applied`, `interview`, `offer`, `rejected`), `interview_step` (`online_test`, `interview_1` sampai `interview_5`), `note`, `applied_at`, `deleted_at`. Unik per pengguna dan lowongan.
- **activity_events:** `id`, `user_id`, `job_id`, `kind` (`saved`, `applied`, `status_changed`), `from_status`, `to_status`, `created_at`. Sumber untuk kotak aktivitas, tanggal perubahan, dan rata-rata lama dibalas. Kegiatan melamar tidak ditulis di sini, karena tanggalnya sudah ada di `applications.applied_at`.

`job_snapshot` membuat lamaran tetap bisa dibaca setelah lowongannya hilang. Satu hari di kotak aktivitas dihitung menurut WIB. Mengurungkan hapus mengembalikan catatan dan tanggalnya.

## Tahap 4 dan 5

- **profile_items:** `id`, `user_id`, `kind` (`skill`, `summary`, `education`, `experience`, `project`, `organization`, `language`, `custom`), `section` (nama bagian buatan sendiri, misalnya Sertifikat), `title`, `subtitle` (jurusan, tempat, atau kemampuan bahasa), `location`, `url`, `gpa`, `start_month`, `end_month`, `is_current`, `bullets`, `deleted_at`. Keahlian dan ringkasan (di `title`) juga disimpan di sini, supaya semuanya bisa diurungkan ke tempat semula. Keahlian yang sama hanya satu per pengguna, begitu juga ringkasan. `start_month` dan `end_month` boleh kosong.
- **profile_sections** (langkah 5.1): urutan bagian, tampil atau tidaknya di CV, dan nama Inggris bagian buatan sendiri.
- **cover_letters:** `id`, `user_id`, `job_id`, `job_snapshot`, `language`, `recipient_name`, `opening`, `why_company`, `why_me`, `closing`, `updated_at`, `deleted_at`.

CV tidak punya salinan isi. CV dibuat dari profil saat diunduh, jadi perubahan di Profil langsung ikut.

## Menghapus akun

Hapus semua baris milik pengguna dalam satu transaksi, termasuk sesi dan catatan email. Laporan lowongan tidak terhubung ke akun, jadi tetap ada. File CV dibaca di browser pengguna dan tidak pernah dikirim ke server. Yang disimpan hanya isian yang sudah diperiksa pengguna.
