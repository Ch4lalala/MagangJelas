"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveJob } from "@/db/saved-jobs";
import { getSession } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { loginQuery, readLoginTarget } from "@/lib/login-target";

export async function save(_previous: unknown, form: FormData) {
  const target = readLoginTarget({
    simpan: String(form.get("simpan")),
    kembali: String(form.get("kembali")),
  });
  if (!target.simpan) return "failed";

  let isLoggedIn: boolean;
  try {
    const login = await getSession();
    isLoggedIn = login !== null;
    if (login && !(await saveJob(login.user.id, target.simpan))) {
      return "failed";
    }
  } catch (error) {
    logError("Lowongan gagal disimpan", error);
    return "failed";
  }
  if (!isLoggedIn) redirect(`/masuk/perlu-masuk-lagi${loginQuery(target)}`);
  revalidatePath("/", "layout");
  return "saved";
}
