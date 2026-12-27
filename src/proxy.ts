import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { localeCookie, routing } from "./i18n/routing";

// Cookie-nya diatur di bawah, karena membuka alamat /en saja belum berarti memilih bahasa
const handleLocale = createMiddleware({ ...routing, localeCookie: false });

// Untuk tautan bahasa yang dibuka di tab baru atau tanpa JavaScript.
// Alamat /id hanya dipakai tautan itu, sedangkan /en juga bisa datang dari situs lain.
function isPickingLanguage(locale: string, headers: Headers) {
  return (
    locale === "id" ||
    (headers.get("sec-fetch-dest") === "document" &&
      headers.get("sec-fetch-site") === "same-origin")
  );
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const locale = pathname.match(/^\/(id|en)(?=\/|$)/)?.[1];

  if (!locale && request.cookies.get(localeCookie.name)?.value === "en") {
    return NextResponse.redirect(
      new URL(`/en${pathname.replace(/\/$/, "")}${search}`, request.url),
    );
  }

  const response = handleLocale(request);
  if (locale && isPickingLanguage(locale, request.headers)) {
    response.cookies.set({ ...localeCookie, value: locale });
  }
  return response;
}

export const config = {
  matcher: "/((?!_next|.*\\..*).*)",
};
