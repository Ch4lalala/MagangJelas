import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { accounts, sessions, users, verifications } from "@/db/schema";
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
    },
  },
  advanced: { ipAddress: { disableIpTracking: true } },
  plugins: [
    magicLink({
      expiresIn: 15 * 60,
      storeToken: "hashed",
      disableSignUp: true,
      async sendMagicLink({ email, url }) {
        await sendEmail({
          to: email,
          subject: "Tautan masuk MagangJelas",
          text: `Buka tautan ini untuk masuk ke MagangJelas:\n\n${url}\n\nTautannya berlaku 15 menit dan hanya bisa dipakai sekali. Kalau kamu tidak memintanya, abaikan email ini.`,
        });
      },
    }),
    nextCookies(),
  ],
});

export async function sendLoginLink(email: string) {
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
        errorCallbackURL: "/masuk/tautan-kedaluwarsa",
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
