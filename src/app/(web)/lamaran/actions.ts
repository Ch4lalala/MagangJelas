"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  deleteApplication,
  moveApplication,
  restoreApplication,
  writeNote,
} from "@/db/applications";
import {
  MAX_NOTE_LENGTH,
  type Stage,
  stageText,
} from "@/lib/application-stage";
import { getSession } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { loginQuery, readLoginTarget } from "@/lib/login-target";

const stages = Object.keys(stageText) as Stage[];

const applicationForm = z.object({
  id: z.coerce.number().pipe(z.int32()),
  change: z.enum([...stages, "note", "delete", "restore"]),
  note: z
    .string()
    // Baris baru dikirim browser sebagai dua huruf
    .transform((note) => note.replaceAll("\r\n", "\n").replaceAll("\0", ""))
    .pipe(z.string().trim().max(MAX_NOTE_LENGTH))
    .default(""),
});

export type ApplicationChange = z.infer<typeof applicationForm>["change"];

function save(
  userId: string,
  { id, change, note }: z.infer<typeof applicationForm>,
) {
  if (change === "note") return writeNote(userId, id, note || null);
  if (change === "delete") return deleteApplication(userId, id);
  if (change === "restore") return restoreApplication(userId, id);
  return moveApplication(userId, id, change);
}

export async function changeApplication(_previous: unknown, form: FormData) {
  const application = applicationForm.safeParse(Object.fromEntries(form));
  if (!application.success) return "failed";

  let isLoggedIn: boolean;
  try {
    const login = await getSession();
    isLoggedIn = login !== null;
    if (login && !(await save(login.user.id, application.data)))
      return "failed";
  } catch (error) {
    logError("Lamaran gagal diubah", error);
    return "failed";
  }
  if (!isLoggedIn) {
    const target = readLoginTarget({ kembali: String(form.get("kembali")) });
    redirect(`/masuk/perlu-masuk-lagi${loginQuery(target)}`);
  }
  revalidatePath("/", "layout");
  return "done";
}
