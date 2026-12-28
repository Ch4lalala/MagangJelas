import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { getPathname } from "@/i18n/navigation";
import { sendEmail } from "./email";
import { logError } from "./log-error";

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

export const auth = betterAuth({
  baseURL: process.env.APP_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    usePlural: true,
    schema: { accounts, sessions, users, verifications },
  }),
  user: {
    additionalFields: {
      role: { type: "string", required: false, input: false },
      locale: { type: "string", required: false, input: false },
    },
  },
  advanced: { ipAddress: { disableIpTracking: true } },
  plugins: [
    magicLink({
      expiresIn: 15 * 60,
      storeToken: "hashed",
      disableSignUp: true,
      async sendMagicLink({ email, url, metadata }) {
        const t = await getTranslations({
          locale: metadata?.locale,
          namespace: "LoginEmail",
        });
        await sendEmail({
          to: email,
          subject: t("subject"),
          text: t("text", { url }),
        });
      },
    }),
  ],
});

export async function sendLoginLink(email: string, locale: Locale) {
  if (email !== adminEmail) return;

  try {
    await db
      .insert(users)
      .values({ id: randomUUID(), name: "", email, role: "admin" })
      .onConflictDoUpdate({ target: users.email, set: { role: "admin" } });
    await auth.api.signInMagicLink({
      headers: new Headers(),
      body: {
        email,
        callbackURL: "/admin",
        errorCallbackURL: getPathname({
          href: "/masuk/tautan-kedaluwarsa",
          locale,
        }),
        metadata: { locale },
      },
    });
  } catch (error) {
    logError("Tautan masuk gagal dikirim", error);
  }
}

// Panggil di setiap halaman, Server Action, dan route handler admin. Jawabannya
// 404, supaya halaman admin tidak ketahuan ada.
export async function requireAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session?.user.role !== "admin" || session.user.email !== adminEmail) {
    notFound();
  }
}
