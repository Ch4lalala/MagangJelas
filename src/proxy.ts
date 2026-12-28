import { type NextRequest, NextResponse } from "next/server";
import { getPublishedJob } from "./db/jobs";

// Halaman di App Router tidak bisa memilih kode 410 atau 429 sendiri
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/masuk/terlalu-sering") {
    return NextResponse.rewrite(request.url, { status: 429 });
  }

  const job = await getPublishedJob(pathname.split("/")[2]);
  if (job && !job.isOpen) {
    return NextResponse.rewrite(request.url, { status: 410 });
  }
}

export const config = {
  matcher: ["/lowongan/:slug", "/masuk/terlalu-sering"],
};
