"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { auth, getSession, sendLoginLink } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { takeLoginSlot } from "@/lib/login-limit";
import { loginQuery, readLoginTarget } from "@/lib/login-target";
import { senderNetwork } from "@/lib/network";
import { EMAIL_COOKIE } from "./email-cookie";

const emailField = z.string().trim().toLowerCase().pipe(z.email().max(254));
// PostgreSQL menolak huruf NUL di dalam teks
const nameField = z
  .string()
  .transform((name) => name.replaceAll("\0", "").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1).max(100));

const readTarget = (form: FormData) =>
  readLoginTarget(
    Object.fromEntries(new URLSearchParams(String(form.get("query")))),
  );
const readQuery = (form: FormData) => loginQuery(readTarget(form));

async function send(form: FormData) {
  const typed = String(form.get("email"));
  const { data: email } = emailField.safeParse(typed);
  if (!email) return { status: "invalid", email: typed } as const;

  let isAllowed: boolean;
  try {
    isAllowed =
      (await takeLoginSlot(senderNetwork(await headers()))) &&
      (await takeLoginSlot(email));
    if (isAllowed) await sendLoginLink(email, readQuery(form));
  } catch (error) {
    logError("Tautan masuk gagal dikirim", error);
    return { status: "failed", email } as const;
  }
  if (!isAllowed) redirect("/masuk/terlalu-sering");
  return { status: "sent", email } as const;
}

export async function requestLink(_previous: unknown, form: FormData) {
  const result = await send(form);
  if (result.status !== "sent") return result;

  (await cookies()).set(EMAIL_COOKIE, result.email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60,
  });
  redirect(`/masuk/cek-email${readQuery(form)}`);
}

export async function resendLink(_previous: unknown, form: FormData) {
  return send(form);
}

export async function startGoogleLogin(_previous: unknown, form: FormData) {
  const query = readQuery(form);
  let url: string | undefined;
  try {
    ({ url } = await auth.api.signInSocial({
      headers: await headers(),
      body: {
        provider: "google",
        callbackURL: `/masuk/selesai${query}`,
        errorCallbackURL: `/masuk${query}`,
      },
    }));
  } catch (error) {
    logError("Masuk dengan Google gagal dimulai", error);
  }
  if (!url) return { status: "googleFailed", email: "" } as const;
  redirect(url);
}

async function storeName(form: FormData) {
  const { data: name } = nameField.safeParse(form.get("name"));
  if (!name) return { status: "nameless", email: "" } as const;

  let isSaved = false;
  try {
    const login = await getSession();
    if (login) {
      await db.update(users).set({ name }).where(eq(users.id, login.user.id));
      isSaved = true;
    }
  } catch (error) {
    logError("Nama gagal disimpan", error);
    return { status: "nameFailed", email: "" } as const;
  }
  if (!isSaved) redirect(`/masuk/perlu-masuk-lagi${readQuery(form)}`);
  return { status: "nameSaved", email: "" } as const;
}

export async function saveName(_previous: unknown, form: FormData) {
  const result = await storeName(form);
  if (result.status !== "nameSaved") return result;
  redirect(readTarget(form).kembali ?? "/");
}

export async function changeName(_previous: unknown, form: FormData) {
  const result = await storeName(form);
  // Menu kiri juga menampilkan namanya
  revalidatePath("/", "layout");
  return result;
}

export async function logOut() {
  await auth.api.signOut({ headers: await headers() });
}
