import { IconBriefcase, IconLogout } from "@tabler/icons-react";
import Link from "next/link";
import { logOut } from "@/app/masuk/actions";
import { getUser } from "@/lib/auth";
import { Logo } from "./logo";
import { ProfilePhoto } from "./profile-photo";

export async function SiteMenu({ isInJobs }: { isInJobs: boolean }) {
  const user = await getUser();

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-line border-b bg-panel px-4 py-2 lg:sticky lg:top-0 lg:h-dvh lg:w-62 lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:pt-[22px] lg:pb-7">
      <div>
        <Link
          href="/"
          className="flex h-11 items-center rounded-control lg:px-3"
        >
          <Logo />
        </Link>
        <nav aria-label="Menu utama" className="mt-[18px] hidden lg:block">
          <p className="mb-2 pl-3 text-ink-muted text-small">Magang</p>
          <Link
            href="/"
            aria-current={isInJobs || undefined}
            className="flex h-11 items-center gap-3 rounded-control px-3 aria-[current]:bg-cream aria-[current]:font-bold"
          >
            <IconBriefcase size={20} aria-hidden />
            Lowongan
          </Link>
        </nav>
      </div>
      {user ? (
        <div className="flex items-center gap-1 lg:flex-col-reverse lg:items-stretch lg:gap-2">
          <div className="flex items-center gap-3 lg:rounded-card lg:border lg:border-line lg:p-2.5">
            <ProfilePhoto name={user.name || user.email} url={user.image} />
            <div className="hidden min-w-0 flex-1 lg:block">
              <p className="truncate font-bold">{user.name}</p>
              <p className="truncate text-ink-muted text-small">{user.email}</p>
            </div>
          </div>
          <form action={logOut}>
            <button
              type="submit"
              className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-control px-3"
            >
              <IconLogout size={20} aria-hidden />
              Keluar
            </button>
          </form>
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
