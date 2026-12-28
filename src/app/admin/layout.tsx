import type { Metadata } from "next";
import { plusJakartaSans } from "../font";
import "../../../design/tokens.css";

export const metadata: Metadata = { title: "MagangJelas" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="id" className={plusJakartaSans.className}>
      <body className="bg-page text-body text-ink">{children}</body>
    </html>
  );
}
