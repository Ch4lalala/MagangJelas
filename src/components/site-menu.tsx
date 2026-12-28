import { IconBriefcase } from "@tabler/icons-react";
import Link from "next/link";
import { Logo } from "./logo";

export function SiteMenu({ isInJobs }: { isInJobs: boolean }) {
  return (
    <header className="shrink-0 border-line border-b bg-panel px-4 py-2 lg:sticky lg:top-0 lg:h-dvh lg:w-62 lg:border-r lg:border-b-0 lg:pt-[22px]">
      <Link href="/" className="flex h-11 items-center rounded-control lg:px-3">
        <Logo />
      </Link>
      <nav aria-label="Menu utama" className="mt-[18px] hidden lg:block">
        <p className="mb-2 pl-3 text-ink-muted text-small">Magang</p>
        <Link
          href="/"
          aria-current={isInJobs || undefined}
          className="flex h-11 items-center gap-3 rounded-control px-3 aria-[current]:bg-cream aria-[current]:font-bold"
        >
          <IconBriefcase size={20} aria-hidden />
          Lowongan
        </Link>
      </nav>
    </header>
  );
}
