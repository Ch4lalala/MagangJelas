import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { hasApplied } from "./db/applications";
import { getPublishedJob } from "./db/jobs";
import { auth } from "./lib/auth";
import { logError } from "./lib/log-error";
import { senderNetwork } from "./lib/network";
import { isLimited, type Limited } from "./lib/request-limit";

// Hanya melaporkan di konsol browser. Diganti menjadi Content-Security-Policy
// setelah login Google terbukti jalan di web yang tayang
const POLICY_HEADER = "Content-Security-Policy-Report-Only";

const contentPolicy = (nonce: string) =>
  [
    "default-src 'self'",
    // React di mode pengembangan memakai eval
    `script-src 'self' 'nonce-${nonce}'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: https://*.googleusercontent.com",
    "connect-src 'self' https://*.posthog.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
  ].join("; ");

// Batasnya dijaga di aksinya sendiri. Aksi tidak bisa memilih kode jawabannya,
// jadi kiriman yang akan ditolak dikenali di sini dari nama isiannya
const limitedForms: [Limited, RegExp][] = [
  ["report", /name="(_\d+_)?reason"/],
  ["alert", /name="(_\d+_)?filters"/],
  ["cv", /^\[\{"skills":/],
];

async function willBeLimited(request: NextRequest) {
  if (request.method !== "POST") return false;
  const body = await request.clone().text();
  const kind = limitedForms.find(([, pattern]) => pattern.test(body))?.[0];
  return kind && isLimited(kind, senderNetwork(request.headers));
}

// Halaman di App Router tidak bisa memilih kode 401, 410, atau 429 sendiri
async function respond(
  request: NextRequest,
  headers: Headers,
  userId?: string,
) {
  const { pathname } = request.nextUrl;
  const answer = (status: number, url: string | URL = request.url) =>
    NextResponse.rewrite(url, { status, request: { headers } });

  if (pathname === "/masuk/terlalu-sering" || (await willBeLimited(request))) {
    return answer(429);
  }
  if (pathname === "/masuk/perlu-masuk-lagi") return answer(401);
  if (!pathname.startsWith("/lowongan/")) {
    return NextResponse.next({ request: { headers } });
  }

  let slug: string;
  try {
    slug = decodeURIComponent(pathname.split("/")[2]);
  } catch {
    // Tanda % yang salah ketik dijawab 500 oleh Next.js kalau sampai ke halamannya
    return answer(404, new URL("/404", request.url));
  }

  // Kalau database mati, halamannya sendiri yang menampilkan kode 500
  try {
    const job = await getPublishedJob(slug);
    const isGone =
      job && !job.isOpen && !(userId && (await hasApplied(userId, job.id)));
    if (isGone) return answer(410);
  } catch {}
  return NextResponse.next({ request: { headers } });
}

const usesSession =
  /^\/(tersimpan|lamaran|profil|pengaturan|lowongan\/[^/]+)?$/;

export async function proxy(request: NextRequest) {
  // Halaman tidak bisa menulis cookie, jadi sesi yang masih dipakai diperpanjang
  // di sini. Sesinya baru habis kalau lama tidak dibuka
  const login = usesSession.test(request.nextUrl.pathname)
    ? await auth.api
        .getSession({ headers: request.headers, returnHeaders: true })
        .catch((error) => logError("Sesi gagal diperpanjang", error))
    : null;
  // Next.js membaca nonce dari sini, lalu memasangnya di semua skripnya
  const policy = contentPolicy(randomUUID());
  const headers = new Headers(request.headers);
  headers.set(POLICY_HEADER, policy);
  const response = await respond(request, headers, login?.response?.user.id);
  response.headers.set(POLICY_HEADER, policy);
  for (const cookie of login?.headers.getSetCookie() ?? []) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}

export const config = {
  // Semua halaman, tetapi bukan file
  matcher: "/((?!_next/|logo/|.*\\.(?:html|js|png|svg|txt|xml|ico)$).*)",
};
