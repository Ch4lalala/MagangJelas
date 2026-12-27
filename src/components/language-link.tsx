"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

export function LanguageLink({
  locale,
  children,
}: {
  locale: "id" | "en";
  children: ReactNode;
}) {
  const pathname = usePathname();
  const query = Object.fromEntries(useSearchParams());

  return (
    <Link
      href={{ pathname, query }}
      locale={locale}
      lang={locale}
      className="-my-3 py-3 font-bold text-ink underline"
    >
      {children}
    </Link>
  );
}
