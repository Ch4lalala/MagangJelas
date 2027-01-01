import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { markApplied } from "@/db/applications";
import { saveJob } from "@/db/saved-jobs";
import { getSession } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { loginQuery, readLoginTarget } from "@/lib/login-target";

const JUST_NOW_MS = 60_000;

export async function GET(request: NextRequest) {
  const target = readLoginTarget(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const login = await getSession();
  if (!login) redirect(`/masuk${loginQuery(target)}`);
  const { user, session } = login;

  // Tautan dari situs lain ke alamat ini tidak boleh ikut menyimpan atau menandai lowongan
  const isJustLoggedIn = Date.now() - session.createdAt.getTime() < JUST_NOW_MS;
  const results: string[] = [];
  let savedJob = "";
  if (target.simpan && isJustLoggedIn) {
    const job = await saveJob(user.id, target.simpan).catch((error) =>
      logError("Lowongan gagal disimpan setelah masuk", error),
    );
    if (job) {
      results.push("simpan");
      savedJob = `&lowongan=${job.slug}&posisi=${job.roleGroups}`;
    }
  }
  if (target.lamar && isJustLoggedIn) {
    const isMarked = await markApplied(user.id, target.lamar).catch((error) =>
      logError("Lamaran gagal ditandai setelah masuk", error),
    );
    if (isMarked) results.push("lamar");
  }

  if (user.role === "admin" && !target.kembali) redirect("/admin");
  // Isi nama boleh dilewati, jadi hanya ditawarkan saat akunnya baru dibuat
  const isNewAccount =
    session.createdAt.getTime() - user.createdAt.getTime() < JUST_NOW_MS;
  if (isNewAccount && isJustLoggedIn) results.push("akun");
  // Dibaca dan dihapus lagi oleh VisitTracker
  const hash = results.length > 0 ? `#baru=${results}${savedJob}` : "";
  if (!user.name && isNewAccount) {
    redirect(`/masuk/nama${loginQuery({ kembali: target.kembali })}${hash}`);
  }
  redirect((target.kembali ?? "/").replace(/#.*/, "") + hash);
}
