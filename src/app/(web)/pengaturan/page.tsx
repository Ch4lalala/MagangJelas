import { IconBell, IconLogout } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { logOut } from "@/app/masuk/actions";
import { ChangeNameForm } from "@/app/masuk/login-form";
import { EmptyState } from "@/components/empty-state";
import { listAlerts } from "@/db/alerts";
import { countApplications } from "@/db/applications";
import { listNewJobs } from "@/db/jobs";
import { listProfileItems } from "@/db/profile";
import { getSavedJobIds } from "@/db/saved-jobs";
import { getSession } from "@/lib/auth";
import { parseJobQuery } from "@/lib/job-query";
import { AlertRow } from "./alert-row";
import { DeleteAccount } from "./delete-account";

export const metadata: Metadata = {
  title: "Pengaturan",
  robots: { index: false },
};

const WEEK_MS = 7 * 86_400_000;
const cardStyle = "rounded-card border border-line bg-panel px-5 pt-7 lg:px-7";

export default async function SettingsPage() {
  const login = await getSession();

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        Pengaturan
      </h1>
      <p className="mt-1.5 mb-7 text-ink-muted">Alert email dan akunmu.</p>
      {login ? (
        <Settings userId={login.user.id} name={login.user.name} />
      ) : (
        <EmptyState
          icon={<IconBell size={30} aria-hidden className="text-stone-dark" />}
          title="Masuk untuk mengatur alert dan akun"
          text="Setelah masuk, kamu bisa dikabari lewat email saat ada lowongan baru yang cocok."
        >
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
            >
              Lihat lowongan
            </Link>
            <Link
              href="/masuk?kembali=/pengaturan"
              className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
            >
              Masuk atau daftar
            </Link>
          </div>
        </EmptyState>
      )}
    </main>
  );
}

async function Settings({ userId, name }: { userId: string; name: string }) {
  const lastWeek = new Date(Date.now() - WEEK_MS);
  const [alerts, savedJobIds, applicationCount, profileItems] =
    await Promise.all([
      listAlerts(userId),
      getSavedJobIds(userId),
      countApplications(userId),
      listProfileItems(userId),
    ]);
  const rows = await Promise.all(
    alerts.map(async ({ id, name, active, filters }) => ({
      id,
      name,
      isActive: active,
      newJobs: (await listNewJobs(parseJobQuery(filters), lastWeek)).length,
    })),
  );

  return (
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
      <section className={`${cardStyle} pb-4`}>
        <h2 className="text-title">Akun</h2>
        <ChangeNameForm name={name} />
        <form action={logOut} className="border-line border-b">
          <button
            type="submit"
            className="flex w-full cursor-pointer items-center gap-3.5 rounded-control py-4 font-bold"
          >
            <IconLogout size={22} aria-hidden />
            Keluar
          </button>
        </form>
        <DeleteAccount
          contents={[
            "Nama, email, dan fotomu",
            ...(profileItems.length > 0 ? ["Profil"] : []),
            ...(savedJobIds.size > 0
              ? [`${savedJobIds.size} lowongan tersimpan`]
              : []),
            ...(applicationCount > 0 ? [`${applicationCount} lamaran`] : []),
            ...(alerts.length > 0 ? [`${alerts.length} alert email`] : []),
          ]}
        />
      </section>
      <section className={`${cardStyle} ${rows.length > 0 ? "pb-4" : "pb-7"}`}>
        <h2 className="text-title">Alert email</h2>
        {rows.length > 0 ? (
          <>
            <p className="text-ink-muted">
              Dikirim sekali sehari, hanya kalau ada yang cocok.
            </p>
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <AlertRow key={row.id} {...row} />
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-ink-muted">
              Belum ada alert. Atur saringan di halaman Lowongan, lalu tekan
              “Buat alert”.
            </p>
            <Link
              href="/"
              className="mt-5 flex h-12 items-center justify-center rounded-control border-[1.5px] border-ink font-bold"
            >
              Lihat lowongan
            </Link>
          </>
        )}
      </section>
    </div>
  );
}
