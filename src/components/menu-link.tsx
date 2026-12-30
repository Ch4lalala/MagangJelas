"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function MenuLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isCurrent =
    pathname === href || (href === "/" && pathname.startsWith("/lowongan/"));

  return (
    <Link
      href={href}
      aria-current={isCurrent || undefined}
      className="flex items-center justify-center rounded-control aria-[current]:bg-cream aria-[current]:font-bold max-lg:h-14 max-lg:flex-auto max-lg:flex-col max-lg:text-small lg:h-11 lg:justify-start lg:gap-3 lg:px-3"
    >
      {children}
    </Link>
  );
}
