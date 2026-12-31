import { IconCheck, IconX } from "@tabler/icons-react";
import type { Metadata } from "next";
import { cardStyle, contactEmail, Explanation, InfoPage } from "../info-page";

export const metadata: Metadata = {
  title: "Aturan lowongan",
  description:
    "Lowongan yang kami terima dan yang kami tolak: hanya magang IT yang dibayar, tanpa biaya apa pun dari peserta.",
};

const lists = [
  {
    title: "Yang kami terima",
    icon: <IconCheck size={22} aria-hidden className="shrink-0 text-ok" />,
    items: [
      "Semua magang yang berhubungan dengan IT.",
      "Magang yang dibayar. Kalau perusahaan tidak menulis angkanya, kami tulis “Dibayar”.",
      "WFO, hybrid, atau WFH dari Indonesia.",
      "WFH dari luar negeri, kalau jelas menerima pelamar dari Indonesia atau dari seluruh dunia.",
    ],
  },
  {
    title: "Yang kami tolak",
    icon: <IconX size={22} aria-hidden className="shrink-0 text-danger" />,
    items: [
      "Yang meminta uang dari peserta, baik untuk pendaftaran, deposit, maupun biaya program.",
      "Yang ternyata tidak dibayar, walaupun kolom gajinya terisi angka.",
      "Yang sudah lewat tanggal tutup. Kalau tanggalnya tidak ada, lowongan hilang 30 hari setelah terakhir dicek.",
    ],
  },
];

export default function JobRulesPage() {
  return (
    <InfoPage
      title="Aturan lowongan"
      text="Semua lowongan di sini melewati pemeriksaan yang sama, dari mana pun asalnya."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        {lists.map(({ title, icon, items }) => (
          <section key={title} className={`${cardStyle} py-7`}>
            <h2 className="text-title">{title}</h2>
            <ul>
              {items.map((item) => (
                <li key={item} className="mt-4 flex gap-3">
                  {icon}
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div
        className={`${cardStyle} grid gap-x-10 gap-y-7 pt-7 pb-8 lg:grid-cols-3`}
      >
        <Explanation title="Dari mana lowongannya?">
          Kami mencari di halaman karier perusahaan dan aplikasi loker, lalu
          memeriksanya satu per satu. Sumbernya selalu tertulis di halaman
          detail. Logo perusahaan bukan tanda kerja sama.
        </Explanation>
        <Explanation title="Ada yang bermasalah?">
          Tekan “Laporkan lowongan ini” di halaman lowongannya. Kami periksa
          sendiri, dan lowongannya dihapus kalau terbukti bermasalah.
        </Explanation>
        <Explanation title="Kamu dari perusahaan?">
          Kalau lowonganmu ada di sini dan perlu diubah atau dihapus, hubungi
          kami lewat email di {contactEmail}.
        </Explanation>
      </div>
    </InfoPage>
  );
}
