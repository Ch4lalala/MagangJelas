import { createHmac, randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { db } from "../src/db";
import { sessions, users } from "../src/db/schema";

// Login lewat email sudah diuji di login.spec.ts, jadi di sini sesinya dibuat langsung
export async function signInAs(context: BrowserContext, email: string) {
  const [id, token] = [randomUUID(), randomUUID()];
  await db.insert(users).values({ id, name: "Budi", email });
  await db.insert(sessions).values({
    id,
    token,
    userId: id,
    expiresAt: new Date(Date.now() + 7 * 86_400_000),
  });
  const signature = createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
    .update(token)
    .digest("base64");
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: encodeURIComponent(`${token}.${signature}`),
      domain: "localhost",
      path: "/",
      httpOnly: true,
    },
  ]);
  return id;
}
