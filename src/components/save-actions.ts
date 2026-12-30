"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteSavedJob, saveJob } from "@/db/saved-jobs";
import { getSession } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { loginQuery, readLoginTarget } from "@/lib/login-target";

async function change(form: FormData, isSaving: boolean) {
  const target = readLoginTarget({
    simpan: String(form.get("simpan")),
    kembali: String(form.get("kembali")),
  });
  if (!target.simpan) return "failed";

  let isLoggedIn: boolean;
  try {
    const login = await getSession();
    isLoggedIn = login !== null;
    if (login) {
      if (!isSaving) await deleteSavedJob(login.user.id, target.simpan);
      else if (!(await saveJob(login.user.id, target.simpan))) return "failed";
    }
  } catch (error) {
    logError(`Lowongan gagal ${isSaving ? "disimpan" : "dihapus"}`, error);
    return "failed";
  }
  if (!isLoggedIn) {
    const { kembali } = target;
    redirect(
      `/masuk/perlu-masuk-lagi${loginQuery(isSaving ? target : { kembali })}`,
    );
  }
  revalidatePath("/", "layout");
  return "done";
}

export async function save(_previous: unknown, form: FormData) {
  return change(form, true);
}

export async function unsave(_previous: unknown, form: FormData) {
  return change(form, false);
}
