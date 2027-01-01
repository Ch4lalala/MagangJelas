"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getReplacedAlert, saveAlert } from "@/db/alerts";
import { getSession } from "@/lib/auth";
import { alertQuery, parseJobQuery } from "@/lib/job-query";
import { logError } from "@/lib/log-error";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { senderNetwork } from "@/lib/network";
import { takeSlot } from "@/lib/request-limit";

export type ReplacedAlert = Awaited<ReturnType<typeof getReplacedAlert>>;
type Answer = {
  status: "created" | "replaced" | "nameless" | "full" | "limited" | "failed";
  replaced?: ReplacedAlert;
};
export type AlertFormState =
  (Answer & { name: FormDataEntryValue | null }) | null;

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
  replacedId: z.uuid().optional().catch(undefined),
});

async function save(form: FormData): Promise<Answer> {
  const alert = alertForm.safeParse(Object.fromEntries(form));
  if (!alert.success) return { status: "nameless" };

  try {
    const login = await getSession();
    if (login) {
      if (!takeSlot("alert", senderNetwork(await headers()))) {
        return { status: "limited" };
      }
      const { name, filters, replacedId } = alert.data;
      const userId = login.user.id;
      const status = await saveAlert(userId, name, filters, replacedId);
      return status === "full"
        ? { status, replaced: await getReplacedAlert(userId) }
        : { status };
    }
  } catch (error) {
    logError("Alert gagal dibuat", error);
    return { status: "failed" };
  }
  const kembali = `/?${form.get("filters")}&alert=buat`;
  redirect(
    `/masuk/perlu-masuk-lagi${loginQuery(readLoginTarget({ kembali }))}`,
  );
}

export async function sendAlertForm(
  previous: AlertFormState,
  form: FormData,
): Promise<AlertFormState> {
  return {
    replaced: previous?.replaced,
    ...(await save(form)),
    name: form.get("name"),
  };
}
