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
  if (target.simpan && isJustLoggedIn) {
    await saveJob(user.id, target.simpan).catch((error) =>
      logError("Lowongan gagal disimpan setelah masuk", error),
    );
  }
  if (target.lamar && isJustLoggedIn) {
    await markApplied(user.id, target.lamar).catch((error) =>
      logError("Lamaran gagal ditandai setelah masuk", error),
    );
  }

  if (user.role === "admin" && !target.kembali) redirect("/admin");
  // Isi nama boleh dilewati, jadi hanya ditawarkan saat akunnya baru dibuat
  const isNewAccount =
    session.createdAt.getTime() - user.createdAt.getTime() < JUST_NOW_MS;
  if (!user.name && isNewAccount) {
    redirect(`/masuk/nama${loginQuery({ kembali: target.kembali })}`);
  }
  redirect(target.kembali ?? "/");
}
