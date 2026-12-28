import type { Metadata } from "next";
import { cardStyle, contactEmail, Explanation, InfoPage } from "../info-page";

export const metadata: Metadata = {
  title: "Kebijakan privasi",
  description:
    "Data apa yang disimpan MagangJelas, untuk apa, dan cara menghapusnya.",
};

const storedData = [
  {
    name: "Nama, email, dan foto dari Google",
    use: "Untuk masuk ke akun dan mengirim email",
  },
  {
    name: "Profil dan isi CV",
    use: "Untuk mengurutkan lowongan serta membuat CV dan cover letter",
  },
  {
    name: "Lowongan tersimpan, lamaran, dan catatannya",
    use: "Untuk menampilkan Tersimpan, Lamaran saya, dan aktivitas harianmu",
  },
  {
    name: "Alert",
    use: "Untuk mengirim lowongan baru yang cocok, paling banyak sekali sehari",
  },
  {
    name: "Laporan lowongan",
    use: "Untuk memeriksa lowongan yang bermasalah",
  },
];

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Kebijakan privasi"
      text="Data apa yang kami simpan, untuk apa, dan cara menghapusnya."
    >
      <section className={`${cardStyle} pt-7 pb-4`}>
        <h2 className="text-title">Data yang kami simpan</h2>
        <dl className="divide-y divide-line">
          {storedData.map(({ name, use }) => (
            <div key={name} className="flex flex-col gap-x-6 py-4 lg:flex-row">
              <dt className="shrink-0 font-bold lg:w-100">{name}</dt>
              <dd>{use}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div
        className={`${cardStyle} grid gap-x-10 gap-y-7 pt-7 pb-8 lg:grid-cols-2`}
      >
        <Explanation title="File CV yang kamu unggah">
          File dihapus setelah dibaca. Nomor HP dan alamat di dalamnya tidak
          ikut disimpan.
        </Explanation>
        <Explanation title="Siapa yang bisa melihat">
          Profil, lamaran, dan dokumenmu hanya bisa dilihat olehmu. Kami tidak
          menjual atau membagikannya ke perusahaan.
        </Explanation>
        <Explanation title="Layanan lain yang kami pakai">
          Google untuk masuk ke akun, dan Resend untuk mengirim email.
        </Explanation>
        <Explanation title="Mengubah atau menghapus data">
          Ubah datamu di Profil. Kalau mau menghapus semuanya, buka Pengaturan
          lalu pilih “Hapus akun dan semua data saya”. Salinan di cadangan kami
          baru hilang setelah 14 hari.
        </Explanation>
        <Explanation title="Ada pertanyaan?">
          Hubungi kami lewat email di {contactEmail}.
        </Explanation>
      </div>
    </InfoPage>
  );
}
