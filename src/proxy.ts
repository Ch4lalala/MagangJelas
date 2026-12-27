import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { LOCALE_COOKIE, routing } from "./i18n/routing";

// Tanpa cookie di sini, supaya yang diingat hanya bahasa yang dipilih lewat tautan bahasa
const handleLocale = createMiddleware({ ...routing, localeCookie: false });

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasLocalePrefix = /^\/(id|en)(\/|$)/.test(pathname);

  if (!hasLocalePrefix && request.cookies.get(LOCALE_COOKIE)?.value === "en") {
    return NextResponse.redirect(
      new URL(`/en${pathname.replace(/\/$/, "")}${search}`, request.url),
    );
  }
  return handleLocale(request);
}

export const config = {
  matcher: "/((?!_next|.*\\..*).*)",
};
