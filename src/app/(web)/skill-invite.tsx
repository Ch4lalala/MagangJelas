import { IconX } from "@tabler/icons-react";
import { cookies } from "next/headers";
import Link from "next/link";

const HIDDEN_COOKIE = "skill_invite_hidden";

async function hide() {
  "use server";
  (await cookies()).set(HIDDEN_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 30 * 24 * 60 * 60,
  });
}

export async function SkillInvite() {
  if ((await cookies()).has(HIDDEN_COOKIE)) return null;

  return (
    <section
      aria-label="Ajakan mengisi keahlian"
      className="mb-4 flex flex-wrap items-center gap-4 rounded-card bg-cream py-4 pr-3 pl-5"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-bold">Isi keahlianmu dulu, yuk</p>
        <p>Nanti lowongan yang paling cocok muncul di atas.</p>
      </div>
      <div className="max-sm:order-last max-sm:basis-full">
        <Link
          href="/profil"
          className="flex h-12 w-fit items-center rounded-control bg-ink px-5 font-bold text-panel"
        >
          Isi profil
        </Link>
      </div>
      <form action={hide}>
        <button
          type="submit"
          aria-label="Tutup ajakan"
          className="flex size-10 cursor-pointer items-center justify-center rounded-control pointer-coarse:size-11"
        >
          <IconX size={20} aria-hidden />
        </button>
      </form>
    </section>
  );
}
