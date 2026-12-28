"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { sendLoginLink } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { takeLoginSlot } from "@/lib/login-limit";
import { senderNetwork } from "@/lib/network";
import { EMAIL_COOKIE } from "./email-cookie";

const emailField = z.string().trim().toLowerCase().pipe(z.email().max(254));

async function send(form: FormData) {
  const typed = String(form.get("email"));
  const { data: email } = emailField.safeParse(typed);
  if (!email) return { status: "invalid", email: typed } as const;

  let isAllowed: boolean;
  try {
    isAllowed = await takeLoginSlot(senderNetwork(await headers()));
  } catch (error) {
    logError("Batas percobaan masuk gagal dibaca", error);
    return { status: "failed", email } as const;
  }
  if (!isAllowed) redirect("/masuk/terlalu-sering");

  // Dikirim setelah halamannya dijawab, supaya email admin tidak bisa ditebak
  // dari jawabannya yang lebih lama
  after(() => sendLoginLink(email));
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
  redirect("/masuk/cek-email");
}

export async function resendLink(_previous: unknown, form: FormData) {
  return send(form);
}
