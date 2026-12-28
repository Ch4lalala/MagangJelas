import type { Metadata } from "next";
import { cardStyle, contactEmail, Explanation, InfoPage } from "../info-page";

export const metadata: Metadata = {
  title: "Kebijakan privasi",
  description:
    "Data apa yang disimpan MagangJelas, untuk apa, dan cara menghapusnya.",
};

const storedData = [
  {
    name: "Laporan lowongan",
    use: "Alasan dan catatan yang kamu tulis, untuk memeriksa lowongan yang bermasalah",
  },
  {
    name: "Percobaan masuk",
    use: "Kode acak dari jaringanmu, bukan alamat IP-nya, untuk menahan percobaan yang terlalu sering",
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
        <Explanation title="Siapa yang bisa melihat">
          Laporanmu hanya dibaca oleh kami, dan tidak mencatat siapa
          pengirimnya. Kami tidak menjual atau membagikannya ke perusahaan.
        </Explanation>
        <Explanation title="Menghapus data">
          Kalau catatan laporanmu memuat data pribadi dan mau dihapus, kirim
          email ke kami. Salinan di cadangan kami baru hilang setelah 30 hari.
        </Explanation>
        <Explanation title="Ada pertanyaan?">
          Hubungi kami lewat email di {contactEmail}.
        </Explanation>
      </div>
    </InfoPage>
  );
}
