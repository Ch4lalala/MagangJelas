"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAlert } from "@/db/alerts";
import { getSession } from "@/lib/auth";
import { alertQuery, parseJobQuery } from "@/lib/job-query";
import { logError } from "@/lib/log-error";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { senderNetwork } from "@/lib/network";
import { takeSlot } from "@/lib/request-limit";

export type AlertStatus =
  "created" | "nameless" | "full" | "limited" | "failed";

const alertForm = z.object({
  // Nama ikut di judul email, jadi harus satu baris. PostgreSQL menolak huruf NUL
  name: z
    .string()
    .transform((name) => name.replaceAll("\0", "").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(100)),
  filters: z.string().transform((text) => {
    const params = new URLSearchParams(text);
    return alertQuery(
      parseJobQuery(
        Object.fromEntries(
          [...params.keys()].map((key) => [key, params.getAll(key)]),
        ),
      ),
    );
  }),
});

async function saveAlert(form: FormData): Promise<AlertStatus> {
  const alert = alertForm.safeParse(Object.fromEntries(form));
  if (!alert.success) return "nameless";

  try {
    const login = await getSession();
    if (login) {
      if (!takeSlot("alert", senderNetwork(await headers()))) return "limited";
      const { name, filters } = alert.data;
      return (await createAlert(login.user.id, name, filters))
        ? "created"
        : "full";
    }
  } catch (error) {
    logError("Alert gagal dibuat", error);
    return "failed";
  }
  const kembali = `/?${form.get("filters")}&alert=buat`;
  redirect(
    `/masuk/perlu-masuk-lagi${loginQuery(readLoginTarget({ kembali }))}`,
  );
}

export async function sendAlertForm(_previous: unknown, form: FormData) {
  return { status: await saveAlert(form), name: form.get("name") };
}
