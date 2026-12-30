import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import {
  accounts,
  emailLog,
  sessions,
  users,
  verifications,
} from "@/db/schema";
import { sendEmail } from "./email";
import { logError } from "./log-error";

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const { GOOGLE_CLIENT_ID = "", GOOGLE_CLIENT_SECRET = "" } = process.env;
export const isGoogleReady =
  GOOGLE_CLIENT_ID !== "" && GOOGLE_CLIENT_SECRET !== "";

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
  socialProviders: isGoogleReady
    ? {
        google: {
          clientId: GOOGLE_CLIENT_ID,
          clientSecret: GOOGLE_CLIENT_SECRET,
        },
      }
    : {},
  account: { updateAccountOnSignIn: false },
  databaseHooks: {
    account: {
      create: {
        // Google hanya dipakai untuk masuk, jadi tokennya tidak perlu disimpan
        before: async (account) => ({
          data: {
            ...account,
            accessToken: null,
            refreshToken: null,
            idToken: null,
          },
        }),
      },
    },
  },
  onAPIError: { errorURL: "/masuk" },
  advanced: { ipAddress: { disableIpTracking: true } },
  plugins: [
    magicLink({
      expiresIn: 15 * 60,
      storeToken: "hashed",
      async sendMagicLink({ email, url }) {
        await sendEmail({
          to: email,
          subject: "Tautan masuk MagangJelas",
          text: `Buka tautan ini untuk masuk ke MagangJelas:\n\n${url}\n\nTautannya berlaku 15 menit dan hanya bisa dipakai sekali. Kalau kamu tidak memintanya, abaikan email ini.`,
        });
        await db
          .insert(emailLog)
          .values({
            kind: "login",
            userId: sql`(select ${users.id} from ${users} where ${users.email} = ${email})`,
          })
          .catch((error) => logError("Catatan email gagal disimpan", error));
      },
    }),
    nextCookies(),
  ],
});

export async function sendLoginLink(email: string, query: string) {
  if (email === adminEmail) {
    await db
      .insert(users)
      .values({ id: randomUUID(), name: "", email, role: "admin" })
      .onConflictDoUpdate({ target: users.email, set: { role: "admin" } });
  }
  await auth.api.signInMagicLink({
    headers: new Headers(),
    body: {
      email,
      callbackURL: `/masuk/selesai${query}`,
      errorCallbackURL: `/masuk/tautan-kedaluwarsa${query}`,
    },
  });
}

// Sesinya diperpanjang di proxy.ts, karena halaman tidak bisa menulis cookie
export const getSession = cache(async () =>
  auth.api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  }),
);

// Untuk tampilan saja. Lowongan tetap bisa dibaca saat sesinya gagal diperiksa
export const getUser = cache(async () => {
  // Di luar catch, karena Next.js memakai error-nya untuk mengenali halaman dinamis
  await headers();
  return getSession().then(
    (login) => login?.user,
    (error) => logError("Sesi gagal dibaca", error),
  );
});

// Panggil di setiap halaman, Server Action, dan route handler admin. Jawabannya
// 404, supaya halaman admin tidak ketahuan ada.
export async function requireAdmin() {
  const session = await getSession();
  if (session?.user.role !== "admin" || session.user.email !== adminEmail) {
    notFound();
  }
}
