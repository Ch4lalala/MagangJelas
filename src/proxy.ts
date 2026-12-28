import { type NextRequest, NextResponse } from "next/server";
import { getPublishedJob } from "./db/jobs";

// Halaman di App Router tidak bisa memilih kode 410 atau 429 sendiri
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/masuk/terlalu-sering") {
    return NextResponse.rewrite(request.url, { status: 429 });
  }

  let slug: string;
  try {
    slug = decodeURIComponent(pathname.split("/")[2]);
  } catch {
    // Tanda % yang salah ketik dijawab 500 oleh Next.js kalau sampai ke halamannya
    return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
  }

  // Kalau database mati, halamannya sendiri yang menampilkan kode 500
  const job = await getPublishedJob(slug).catch(() => null);
  if (job && !job.isOpen) {
    return NextResponse.rewrite(request.url, { status: 410 });
  }
}

export const config = {
  matcher: ["/lowongan/:slug", "/masuk/terlalu-sering"],
};
