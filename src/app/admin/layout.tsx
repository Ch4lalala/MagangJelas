import { requireAdmin } from "@/lib/auth";
import { metadata as notFoundMetadata } from "../not-found";

// Judul tab 404-nya harus sama dengan alamat yang salah, supaya admin tidak ketahuan ada
export const generateMetadata = () =>
  requireAdmin().then(
    () => ({ title: "Admin" }),
    () => notFoundMetadata,
  );

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
