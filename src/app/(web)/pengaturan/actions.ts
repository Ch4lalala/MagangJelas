"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { deleteAlert, restoreAlert, switchAlert } from "@/db/alerts";
import { loginAttempts, users, verifications } from "@/db/schema";
import { auth, getSession } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { hashSender } from "@/lib/login-limit";

const alertForm = z.object({
  id: z.uuid(),
  change: z.enum(["on", "off", "delete", "restore"]),
});

export async function changeAlert(_previous: unknown, form: FormData) {
  const alert = alertForm.safeParse(Object.fromEntries(form));
  if (!alert.success) return "failed";
  const { id, change } = alert.data;

  let isLoggedIn: boolean;
  try {
    const login = await getSession();
    isLoggedIn = login !== null;
    if (login) {
      const userId = login.user.id;
      if (change === "delete") await deleteAlert(userId, id);
      else if (change !== "restore")
        await switchAlert(userId, id, change === "on");
      else if (!(await restoreAlert(userId, id))) return "failed";
    }
  } catch (error) {
    logError("Alert gagal diubah", error);
    return "failed";
  }
  if (!isLoggedIn) redirect("/masuk/perlu-masuk-lagi?kembali=/pengaturan");
  revalidatePath("/pengaturan");
  return "done";
}

export async function deleteAccount(_previous: unknown, form: FormData) {
  const confirmation = String(form.get("confirmation")).trim().toLowerCase();
  if (confirmation !== "hapus") return "unconfirmed";

  let isLoggedIn: boolean;
  try {
    const login = await getSession();
    isLoggedIn = login !== null;
    if (login) {
      const { id, email } = login.user;
      await db.transaction(async (tx) => {
        // Sesi, simpanan, alert, dan catatan emailnya ikut terhapus
        await tx.delete(users).where(eq(users.id, id));
        // Dua tabel ini tidak menunjuk ke akun: tautan masuk yang belum dipakai
        // memuat emailnya, dan percobaan masuk memuat hash emailnya
        await tx
          .delete(verifications)
          .where(
            sql`strpos(${verifications.value}, ${JSON.stringify(email)}) > 0`,
          );
        await tx
          .delete(loginAttempts)
          .where(eq(loginAttempts.networkHash, hashSender(email)));
      });
      await auth.api.signOut({ headers: await headers() });
    }
  } catch (error) {
    logError("Akun gagal dihapus", error);
    return "failed";
  }
  redirect(isLoggedIn ? "/" : "/masuk/perlu-masuk-lagi?kembali=/pengaturan");
}
