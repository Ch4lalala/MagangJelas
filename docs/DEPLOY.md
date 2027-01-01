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

1. Sebelum mengubah apa pun, tunjukkan daftar langkah beserta perintahnya, lalu tunggu pemilik menulis persis "setuju pasang". Jawaban "setuju" saja belum cukup. Perintah yang hanya membaca boleh dijalankan.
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

Semuanya berjalan lewat Docker Compose, di `deploy/compose.yml`. Setiap container menyala lagi sendiri kalau berhenti atau server dinyalakan ulang.

| Container | Batas RAM awal | Catatan |
| --- | --- | --- |
| caddy | 128 MB | Sertifikat otomatis dan halaman 502–504 |
| web | 768 MB | Hasil build `standalone` |
| worker | 768 MB | Pekerjaan berkala. Satu halaman web yang sangat besar bisa memakai 400 MB |
| postgres | 1 GB | Data di volume tetap |
| latex | 512 MB | Mulai tahap 5 |

Totalnya sekitar 3,2 GB, sisanya untuk Ubuntu. Tambahkan swap 2 GB. Sesuaikan batasnya setelah melihat pemakaian asli dengan `docker stats`.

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

- Situs resmi dan logo hanya dicari untuk lowongan yang lolos saringan. Sisa jatah Brave dipakai mencari perusahaan baru, dan jumlahnya ditulis di log.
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

Tunggu Actions-nya hijau, lalu di server:

```sh
cd /opt/magangjelas && git pull
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$(git rev-parse HEAD)/" deploy/.env
cd deploy
sudo docker compose pull
sudo docker compose exec worker deploy/backup.sh
sudo docker compose run --rm --no-deps --user 0 --cap-add CHOWN --cap-add DAC_READ_SEARCH caddy chown -R 1000:1000 /data
sudo docker compose run --rm worker node src/db/migrate.ts
sudo docker compose up -d
sudo docker compose restart caddy
sudo docker image prune -af --filter until=168h
```

Baris `chown` memastikan Caddy, yang tidak berjalan sebagai root, bisa membaca sertifikatnya. Tanpa itu Caddy tidak menyala setelah versi lama yang memakai root pernah berjalan. Baris terakhir menghapus image lama yang tidak dipakai. Kalau dibutuhkan lagi, image-nya masih ada di GitHub.

Kembali ke versi sebelumnya: `git checkout <commit>`, ulangi baris `sed`, lalu `sudo docker compose up -d`. Migrasinya tidak dibatalkan. Untuk maju lagi, jalankan `git checkout main`, lalu semua perintah di atas dari baris `sed`.

Migrasi harus tetap cocok dengan versi aplikasi sebelumnya, supaya langkah 5 bisa dilakukan.

## Pemasangan pertama

Urutan ini dijalankan sekali. Setiap bagian menunggu pemilik setuju.

1. Pasang pembaruan Ubuntu, lalu nyalakan ulang server.

   ```sh
   sudo apt-get update
   sudo DEBIAN_FRONTEND=noninteractive apt-get -y -o Dpkg::Options::=--force-confold full-upgrade
   sudo reboot
   ```

2. Setelah login kunci terbukti dari jendela kedua dan pemilik setuju, matikan login kata sandi dan root.

   ```sh
   printf 'PasswordAuthentication no\nPermitRootLogin no\n' | sudo tee /etc/ssh/sshd_config.d/00-magangjelas.conf
   sudo sshd -t && sudo systemctl reload ssh
   ```

3. Pasang Docker dari sumber resminya.

   ```sh
   sudo install -m 0755 -d /etc/apt/keyrings
   sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
   echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable" | sudo tee /etc/apt/sources.list.d/docker.list
   sudo apt-get update
   sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
   ```

4. Tutup semua port selain 22, 80, dan 443.

   ```sh
   sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
   sudo ufw --force enable
   ```

5. Ambil kodenya dan siapkan `.env`. Tiga kunci acak dibuat di server tanpa ditampilkan.

   ```sh
   sudo install -d -o ubuntu -g ubuntu /opt/magangjelas
   git clone https://github.com/Ch4lalala/MagangJelas.git /opt/magangjelas
   cd /opt/magangjelas/deploy
   install -m 600 ../.env.example .env
   for key in BETTER_AUTH_SECRET POSTGRES_PASSWORD BACKUP_ENCRYPTION_KEY; do sed -i "s/^$key=.*/$key=$(openssl rand -hex 32)/" .env; done
   sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$(git rev-parse HEAD)/" .env
   ```

6. Pemilik mengisi sisanya dengan `nano /opt/magangjelas/deploy/.env`: `ADMIN_EMAIL`, `RESEND_API_KEY`, `EMAIL_FROM`, `AI_API_KEY`, `BRAVE_SEARCH_API_KEY`, `APIFY_TOKEN`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, dan `R2_SECRET_ACCESS_KEY`. `BACKUP_ENCRYPTION_KEY` disalin ke tempat aman di luar server. `APP_URL` dan `DATABASE_URL` di file itu tidak dipakai di server. Periksa yang masih kosong tanpa menampilkan isinya:

   ```sh
   awk -F= '/^[A-Z0-9_]+=$/ {print $1}' /opt/magangjelas/deploy/.env
   ```

   Yang boleh kosong hanya `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, dan `LATEX_URL`.

7. Pemilik membuat catatan `A` di Cloudflare untuk `magangjelas.web.id` dan `www`, dengan status **DNS only**.

8. Nyalakan. Kedua paket di GitHub (`magangjelas-web` dan `magangjelas-worker`) harus berstatus Public supaya bisa diambil.

   ```sh
   cd /opt/magangjelas/deploy
   sudo docker compose pull
   sudo docker compose run --rm --no-deps --user 0 --cap-add CHOWN --cap-add DAC_READ_SEARCH caddy chown -R 1000:1000 /data
   sudo docker compose run --rm worker node src/db/migrate.ts
   sudo docker compose up -d
   sudo docker compose ps
   curl -sI https://magangjelas.web.id | head -3
   ```

9. Setelah sertifikatnya terbit, pemilik mengatur SSL/TLS Cloudflare ke **Full (strict)**, lalu menyalakan proxy. Baru setelah itu port web dibatasi untuk Cloudflare:

   ```sh
   sudo cp /opt/magangjelas/deploy/cloudflare-only.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now cloudflare-only
   ```

   Dari laptop, `curl -m 5 -k https://<alamat server>` harus gagal, dan webnya tetap terbuka. Ulangi pemeriksaan ini setelah server dinyalakan ulang. Aturannya hanya menjaga IPv4, jadi jangan membuat catatan `AAAA` ke server. Kalau web mati: `sudo iptables -F DOCKER-USER && sudo systemctl disable cloudflare-only`.

10. Buat cadangan pertama, lalu kembalikan ke database kosong seperti di bagian Cadangan.

11. Pengisian awal dengan batas 50. Dijalankan di latar, jadi tetap jalan walaupun SSH terputus.

    ```sh
    sudo docker compose run -d --name isi-awal worker npm run isi-awal -- --batas=50
    sudo docker logs -f isi-awal
    sudo docker rm isi-awal
    ```

12. Saat web diumumkan, nyalakan jadwal harian dan izinkan mesin pencari.

    ```sh
    sed -i 's/^SITE_LAUNCHED=.*/SITE_LAUNCHED=true/' /opt/magangjelas/deploy/.env
    cd /opt/magangjelas/deploy && sudo docker compose up -d
    ```

## Keamanan server

- Login SSH hanya dengan kunci. Kata sandi dan login root dimatikan setelah kuncinya terbukti bekerja di jendela kedua.
- Yang terbuka ke internet hanya port 22, 80, dan 443. Port 80 dan 443 hanya menerima Cloudflare, lewat `deploy/cloudflare-only.sh`. Kalau daftar alamat di `Caddyfile` berubah, jalankan `sudo systemctl restart cloudflare-only`.
- Jangan menulis `ports:` untuk postgres. Docker melewati aturan UFW, jadi portnya bisa terbuka walaupun UFW aktif.
- Semua container berjalan sebagai pengguna biasa, tanpa hak tambahan, dan dengan batas memori dan jumlah proses. Isi volume `caddy` harus milik pengguna 1000.
- Caddy menolak kiriman di atas 1 MiB.
- Pembaruan keamanan Ubuntu otomatis.
- `.env` hanya bisa dibaca pemiliknya, dan tidak pernah masuk image.
- Log tidak memuat isi data. Postgres tidak mencatat kueri yang ditolak, aplikasi mencatatnya hanya dengan kode dan nama aturannya, dan Caddy tidak mencatat alamat pengunjung.

## Header pengaman

Header tetapnya ada di `next.config.ts`, dan CSP per halaman di `src/proxy.ts`. Keduanya dinaikkan bertahap:

1. CSP mulai dengan `Content-Security-Policy-Report-Only`: pelanggarannya hanya tampil di konsol browser. Setelah login Google dan semua halaman terbukti jalan di web yang tayang, ganti `POLICY_HEADER` menjadi `Content-Security-Policy`.
2. HSTS mulai 1 hari (`max-age=86400`). Kalau tidak ada masalah, naikkan ke 1 tahun (`max-age=31536000`), tanpa `preload`. Browser mengingatnya selama itu, jadi HTTPS tidak boleh dimatikan lagi.

PostHog hanya ada di `connect-src`, karena skripnya ikut dalam kode kita. Skrip dari situs lain ditolak CSP. Web Analytics Cloudflare dimatikan pemilik karena itu. Kalau dinyalakan lagi, tambahkan dulu `static.cloudflareinsights.com` ke CSP.

## Halaman saat aplikasi mati

Caddy menampilkan file HTML biasa untuk 502, 503, dan 504, dengan CSS di dalam filenya. Halamannya mencoba lagi setiap 30 detik. Desainnya `error-503`, filenya `deploy/503.html`, dan ketiganya dijawab dengan kode 503.

## Cadangan

- `pg_dump` setiap hari jam 03.00 WIB, dienkripsi, lalu dikirim ke Cloudflare R2. Kunci R2-nya hanya bisa membuka satu bucket cadangan itu.
- Hapus otomatis cadangan yang lebih dari 30 hari. Angkanya sama dengan yang ditulis di kebijakan privasi.
- Kunci enkripsinya juga disimpan pemilik di luar VPS. Tanpa kunci itu, cadangannya tidak bisa dibuka lagi.
- Cadangan dianggap ada hanya setelah pernah dicoba dikembalikan.
- Beri tahu pemilik lewat email kalau pencadangan gagal.

Mencoba mengembalikan cadangan terbaru ke database kosong bernama `pulih`:

```sh
cd /opt/magangjelas/deploy
sudo docker compose exec worker bash -euo pipefail -c '
  name=$(rclone lsf "R2:$R2_BUCKET" --include "magangjelas-*.dump.enc" | sort | tail -1)
  createdb pulih
  rclone cat "R2:$R2_BUCKET/$name" | openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY | pg_restore --dbname=pulih --exit-on-error
  for database in magangjelas pulih; do psql -d $database -c "select status, count(*) from jobs group by 1 order by 1"; done'
sudo docker compose exec worker dropdb pulih
```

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
