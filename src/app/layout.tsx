import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { OfflineSupport } from "@/components/offline-support";
import "../../design/tokens.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
});

export const metadata: Metadata = {
  title: { default: "MagangJelas", template: "%s | MagangJelas" },
  description:
    "Papan magang IT untuk mahasiswa Indonesia yang hanya menampilkan magang yang membayar pesertanya.",
};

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
