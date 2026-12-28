import { type NextRequest, NextResponse } from "next/server";
import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";
import { getPublishedJob } from "./db/jobs";
import { routing } from "./i18n/routing";

const LOCALE_COOKIE = "NEXT_LOCALE";
const handleLocale = createMiddleware(routing);

export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const prefix = url.pathname.match(/^\/(id|en)(?=\/|$)/)?.[1];
  const requested = url.searchParams.get("bahasa") ?? prefix;

  // Bahasa hanya diingat dari ?bahasa= di tautan bahasa, atau dari awalan /id
  // yang selalu berarti minta bahasa Indonesia. Membuka /en saja belum memilih.
  if (
    hasLocale(routing.locales, requested) &&
    (requested === "id" || url.searchParams.has("bahasa"))
  ) {
    const path = prefix ? url.pathname.slice(3) : url.pathname;
    url.pathname = requested === "en" ? `/en${path}` : path;
    url.searchParams.delete("bahasa");

    const response = NextResponse.redirect(url);
    response.cookies.set(LOCALE_COOKIE, requested, {
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return response;
  }

  if (!prefix && request.cookies.get(LOCALE_COOKIE)?.value === "en") {
    url.pathname = `/en${url.pathname}`;
    return NextResponse.redirect(url);
  }

  const slug = url.pathname.match(/^(?:\/en)?\/lowongan\/([^/]+)$/)?.[1];
  const job = slug && (await getPublishedJob(slug));
  const status =
    job && !job.isOpen
      ? 410
      : /^(?:\/en)?\/masuk\/terlalu-sering$/.test(url.pathname) && 429;
  if (status) {
    // Halaman di App Router tidak bisa memilih kode 410 atau 429 sendiri
    if (!prefix) url.pathname = `/id${url.pathname}`;
    return NextResponse.rewrite(url, {
      status,
      headers: handleLocale(request).headers,
    });
  }
  return handleLocale(request);
}

export const config = {
  matcher: "/((?!_next|(?:admin|api)(?:/|$)|.*\\..*).*)",
};
