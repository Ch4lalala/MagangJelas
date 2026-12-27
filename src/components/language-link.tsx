"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

export function LanguageLink({
  locale,
  children,
}: {
  locale: "id" | "en";
  children: ReactNode;
}) {
  const query = new URLSearchParams(useSearchParams());
  query.set("bahasa", locale);

  return (
    <a
      href={`${usePathname()}?${query}`}
      lang={locale}
      className="-my-3 py-3 font-bold text-ink underline"
    >
      {children}
    </a>
  );
}
