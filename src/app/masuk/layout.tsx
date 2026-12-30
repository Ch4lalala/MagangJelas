import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = { robots: { index: false } };

export default function LoginLayout({ children }: LayoutProps<"/masuk">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-20 items-center justify-between gap-4 px-4 lg:pr-10 lg:pl-7">
        <Logo />
        <Link
          href="/"
          className="-my-3 py-3 text-right font-bold text-small underline"
        >
          Kembali ke lowongan
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 lg:px-10">
        {children}
      </main>
      <SiteFooter hasReportHint={false} />
    </div>
  );
}
