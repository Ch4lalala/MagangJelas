import { createHmac } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { loginAttempts } from "@/db/schema";

const MAX_ATTEMPTS = 5;

export async function takeLoginSlot(sender: string) {
  // Alamat IP dan email tidak disimpan. Tanpa kunci rahasianya, hash ini tidak bisa ditebak balik
  const networkHash = createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
    .update(sender)
    .digest("base64");

  await db
    .delete(loginAttempts)
    .where(lt(loginAttempts.startedAt, sql`now() - interval '15 minutes'`));
  const [attempt] = await db
    .insert(loginAttempts)
    .values({ networkHash })
    .onConflictDoUpdate({
      target: loginAttempts.networkHash,
      set: { count: sql`${loginAttempts.count} + 1` },
    })
    .returning();
  return attempt.count <= MAX_ATTEMPTS;
}
