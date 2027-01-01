import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { connection } from "next/server";
import { OfflineSupport } from "@/components/offline-support";
import "../../design/tokens.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
});

export async function generateMetadata(): Promise<Metadata> {
  // APP_URL dan SITE_LAUNCHED baru ada saat aplikasinya berjalan, tidak saat build
  await connection();
  return {
    metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
    title: { default: "MagangJelas", template: "%s | MagangJelas" },
    description:
      "Papan magang IT untuk mahasiswa Indonesia yang hanya menampilkan magang yang membayar pesertanya.",
    robots: process.env.SITE_LAUNCHED === "true" ? null : { index: false },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={plusJakartaSans.className}>
      <body className="bg-page text-body text-ink">
        {children}
        <OfflineSupport />
      </body>
    </html>
  );
}
