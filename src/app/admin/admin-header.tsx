import Image from "next/image";
import Link from "next/link";
import icon from "../../../design/logo/ikon-di-latar-gelap.svg";
import { signOut } from "./actions";

const menu = [
  { href: "/admin", label: "Antrean" },
  { href: "/admin/tampil", label: "Sudah tampil" },
  { href: "/admin/laporan", label: "Laporan" },
  { href: "/admin/perusahaan", label: "Perusahaan pantauan" },
  { href: "/admin/pengguna", label: "Pengguna" },
  { href: "/admin/tambah", label: "Tambah lowongan" },
] as const;

export function AdminHeader({
  current,
}: {
  current: (typeof menu)[number]["href"];
}) {
  return (
    <header className="flex min-h-16 flex-wrap items-center gap-x-7 bg-ink px-4 py-2 text-panel lg:px-10 [&_:focus-visible]:outline-panel!">
      <span className="flex items-center gap-2.5 text-subtitle">
        <Image src={icon} alt="" width={28} height={28} />
        MagangJelas admin
      </span>
      <nav
        aria-label="Menu admin"
        className="order-last flex basis-full flex-wrap gap-x-7 md:order-none md:flex-1 md:basis-0"
      >
        {menu.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={href === current ? "page" : undefined}
            className="py-2.5 aria-[current]:font-bold aria-[current]:underline"
          >
            {label}
          </Link>
        ))}
      </nav>
      <form action={signOut} className="ml-auto">
        <button type="submit" className="cursor-pointer py-2.5">
          Keluar
        </button>
      </form>
    </header>
  );
}
