import type { Metadata } from "next";
import Link from "next/link";
import { cardStyle, contactEmail, Explanation, InfoPage } from "../info-page";

export const metadata: Metadata = {
  title: "Kebijakan privasi",
  description:
    "Data apa yang disimpan MagangJelas, untuk apa, dan cara menghapusnya.",
};

const storedData = [
  {
    name: "Nama, email, dan foto dari Google",
    use: "Untuk masuk ke akun dan mengirim tautan masuk",
  },
  {
    name: "Profil",
    use: "Keahlian untuk mengurutkan lowongan, serta pendidikan, pengalaman, dan isi lain yang kamu tulis sendiri atau ambil dari CV",
  },
  {
    name: "Lowongan tersimpan",
    use: "Supaya bisa kamu buka lagi dari perangkat mana pun",
  },
  {
    name: "Lamaran",
    use: "Lowongan yang kamu tandai sudah dilamar beserta tanggal, status, dan catatanmu, supaya bisa kamu pantau",
  },
  {
    name: "Aktivitas",
    use: "Kapan kamu menyimpan lowongan dan mengubah status lamaran, untuk kotak aktivitas dan ringkasanmu",
  },
  {
    name: "Alert email",
    use: "Saringan yang kamu pilih, untuk mengirim lowongan baru yang cocok",
  },
  {
    name: "Catatan email",
    use: "Kapan email masuk dan alert dikirim ke akunmu, bukan isinya, untuk membatasi jumlah kiriman",
  },
  {
    name: "Jenis browser",
    use: "Dicatat otomatis saat kamu masuk, dan terhapus saat kamu keluar",
  },
  {
    name: "Laporan lowongan",
    use: "Alasan dan catatan yang kamu tulis, untuk memeriksa lowongan yang bermasalah",
  },
  {
    name: "Percobaan masuk",
    use: "Kode acak dari jaringan dan emailmu, bukan alamat IP atau emailnya, untuk menahan percobaan yang terlalu sering",
  },
];

const usageData = [
  {
    name: "Yang dicatat",
    use: "Halaman yang dibuka, pencarian dan saringan dipakai (nama saringannya saja), lowongan yang dibuka, disimpan, atau ditekan tombol lamarnya (lowongan yang mana dan kelompok posisinya), tujuan tombol lamar (LinkedIn, web perusahaan, atau email), lamaran ditandai, status lamaran diubah, alert dibuat, CV mulai dan selesai dibaca, serta akun baru dibuat",
  },
  {
    name: "Yang tidak pernah dikirim",
    use: "Nama, email, nomor akun, kata yang kamu cari, isi CV dan profil, serta catatan lamaranmu. Halaman masuk tidak dicatat sama sekali",
  },
  {
    name: "Tanpa cookie",
    use: "PostHog tidak menyimpan apa pun di perangkatmu. Alamat IP dan jenis browsermu hanya dipakai untuk membuat kode acak yang berganti setiap hari, lalu dibuang",
  },
];

const DataList = ({ items }: { items: typeof storedData }) => (
  <dl className="divide-y divide-line">
    {items.map(({ name, use }) => (
      <div key={name} className="flex flex-col gap-x-6 py-4 lg:flex-row">
        <dt className="shrink-0 font-bold lg:w-100">{name}</dt>
        <dd>{use}</dd>
      </div>
    ))}
  </dl>
);

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Kebijakan privasi"
      text="Data apa yang kami simpan, untuk apa, dan cara menghapusnya."
    >
      <section className={`${cardStyle} pt-7 pb-4`}>
        <h2 className="text-title">Data yang kami simpan</h2>
        <DataList items={storedData} />
      </section>
      <section className={`${cardStyle} pt-7 pb-4`}>
        <h2 className="text-title">Cara kami menghitung pemakaian web</h2>
        <p className="mt-2">
          Kami memakai PostHog, yang menyimpan datanya di Uni Eropa, untuk tahu
          bagian web mana yang dipakai. Catatannya tidak dihubungkan dengan
          akunmu.
        </p>
        <DataList items={usageData} />
      </section>
      <div
        className={`${cardStyle} grid gap-x-10 gap-y-7 pt-7 pb-8 lg:grid-cols-2`}
      >
        <Explanation title="Siapa yang bisa melihat">
          Pengunjung lain tidak bisa melihat akun, profil, lowongan tersimpan,
          lamaran, dan alertmu. Laporanmu hanya dibaca oleh kami, dan tidak
          mencatat siapa pengirimnya. Kami tidak menjual atau membagikannya ke
          perusahaan.
        </Explanation>
        <Explanation title="Layanan lain yang kami pakai">
          Google untuk masuk ke akun, Resend untuk mengirim email, dan PostHog
          untuk menghitung pemakaian web.
        </Explanation>
        <Explanation title="Menghapus data">
          Akun dan semua datanya bisa kamu hapus sendiri di{" "}
          <Link href="/pengaturan" className="underline">
            Pengaturan
          </Link>
          . Kalau catatan laporanmu mau dihapus, kirim email ke kami. Salinan di
          cadangan kami baru hilang setelah 30 hari.
        </Explanation>
        <Explanation title="Ada pertanyaan?">
          Hubungi kami lewat email di {contactEmail}.
        </Explanation>
      </div>
    </InfoPage>
  );
}
