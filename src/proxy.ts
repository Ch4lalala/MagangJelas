import { type NextRequest, NextResponse } from "next/server";
import { getApplication } from "./db/applications";
import { getPublishedJob } from "./db/jobs";
import { auth } from "./lib/auth";
import { logError } from "./lib/log-error";

// Halaman di App Router tidak bisa memilih kode 401, 410, atau 429 sendiri
async function respond(request: NextRequest, userId?: string) {
  const { pathname } = request.nextUrl;
  if (
    ["/", "/tersimpan", "/lamaran", "/profil", "/pengaturan"].includes(pathname)
  ) {
    return NextResponse.next();
  }
  if (pathname === "/masuk/terlalu-sering") {
    return NextResponse.rewrite(request.url, { status: 429 });
  }
  if (pathname === "/masuk/perlu-masuk-lagi") {
    return NextResponse.rewrite(request.url, { status: 401 });
  }

  let slug: string;
  try {
    slug = decodeURIComponent(pathname.split("/")[2]);
  } catch {
    // Tanda % yang salah ketik dijawab 500 oleh Next.js kalau sampai ke halamannya
    return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
  }

  // Kalau database mati, halamannya sendiri yang menampilkan kode 500
  try {
    const job = await getPublishedJob(slug);
    const isGone =
      job && !job.isOpen && !(userId && (await getApplication(userId, job.id)));
    if (isGone) return NextResponse.rewrite(request.url, { status: 410 });
  } catch {}
  return NextResponse.next();
}

export async function proxy(request: NextRequest) {
  // Halaman tidak bisa menulis cookie, jadi sesi yang masih dipakai diperpanjang
  // di sini. Sesinya baru habis kalau lama tidak dibuka
  const login = await auth.api
    .getSession({ headers: request.headers, returnHeaders: true })
    .catch((error) => logError("Sesi gagal diperpanjang", error));
  const response = await respond(request, login?.response?.user.id);
  for (const cookie of login?.headers.getSetCookie() ?? []) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}

export const config = {
  matcher: [
    "/",
    "/tersimpan",
    "/lamaran",
    "/profil",
    "/pengaturan",
    "/lowongan/:slug",
    "/masuk/terlalu-sering",
    "/masuk/perlu-masuk-lagi",
  ],
};
