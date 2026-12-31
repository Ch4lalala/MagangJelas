"use client";

import { type ReactNode, useState } from "react";

export function JobPages({
  page,
  children,
}: {
  page: number;
  children: ReactNode;
}) {
  const [shown, setShown] = useState({ page, slide: "" });
  if (page !== shown.page) {
    setShown({
      page,
      slide: `animate-slide ${page > shown.page ? "[--slide-from:48px]" : "[--slide-from:-48px]"}`,
    });
  }

  return (
    <ul
      key={page}
      className={`grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3 in-data-loading:skeleton ${shown.slide}`}
    >
      {children}
    </ul>
  );
}
