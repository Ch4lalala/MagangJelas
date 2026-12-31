import {
  IconBookmark,
  IconBriefcase,
  IconLayoutKanban,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { displayName } from "@/lib/display-name";
import { Logo } from "./logo";
import { MenuLink } from "./menu-link";
import { ProfilePhoto } from "./profile-photo";

export async function SiteMenu() {
  const user = await getUser();

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-line border-b bg-panel px-4 py-2 max-lg:relative max-lg:z-10 lg:sticky lg:top-0 lg:h-dvh lg:w-62 lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:pt-[22px] lg:pb-7">
      <div>
        <Link
          href="/"
          className="flex h-11 items-center rounded-control lg:px-3"
        >
          <Logo />
        </Link>
        <nav
          aria-label="Menu utama"
          className="flex gap-1 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:border-line max-lg:border-t max-lg:bg-panel max-lg:p-1 lg:mt-[18px] lg:flex-col"
        >
          <p className="mb-1 pl-3 text-ink-muted text-small max-lg:hidden">
            Magang
          </p>
          <MenuLink href="/">
            <IconBriefcase size={20} aria-hidden />
            Lowongan
          </MenuLink>
          <MenuLink href="/tersimpan">
            <IconBookmark size={20} aria-hidden />
            Tersimpan
          </MenuLink>
          <MenuLink href="/lamaran">
            <IconLayoutKanban size={20} aria-hidden />
            Lamaran saya
          </MenuLink>
          <p className="mt-[18px] mb-1 pl-3 text-ink-muted text-small max-lg:hidden">
            Akun
          </p>
          <MenuLink href="/profil">
            <IconUser size={20} aria-hidden />
            Profil
          </MenuLink>
          <MenuLink href="/pengaturan">
            <IconSettings size={20} aria-hidden />
            Pengaturan
          </MenuLink>
        </nav>
      </div>
      {user ? (
        <div className="flex items-center gap-3 lg:rounded-card lg:border lg:border-line lg:p-2.5">
          <ProfilePhoto name={displayName(user)} url={user.image} />
          <div className="hidden min-w-0 flex-1 lg:block">
            <p className="truncate font-bold">{displayName(user)}</p>
            <p className="truncate text-ink-muted text-small">{user.email}</p>
          </div>
        </div>
      ) : (
        <Link
          href="/masuk"
          className="flex h-11 items-center justify-center rounded-control border-[1.5px] border-ink px-3 font-bold max-lg:text-small lg:h-12"
        >
          Masuk atau daftar
        </Link>
      )}
    </header>
  );
}
