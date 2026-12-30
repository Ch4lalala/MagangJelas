import Link from "next/link";

const linkStyle = "-my-3 py-3 font-bold text-ink underline";

export function SiteFooter({ hasReportHint = true }) {
  return (
    <footer className="flex flex-wrap justify-end gap-x-7 gap-y-6 border-line border-t px-4 pt-6 pb-9 text-ink-muted text-small lg:px-10">
      {hasReportHint && (
        <p className="grow max-lg:basis-full">
          Ada lowongan yang bermasalah? Laporkan dari halaman lowongannya.
        </p>
      )}
      <Link href="/aturan-lowongan" className={linkStyle}>
        Aturan lowongan
      </Link>
      <Link href="/privasi" className={linkStyle}>
        Privasi
      </Link>
    </footer>
  );
}
