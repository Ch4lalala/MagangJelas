import { IconLayoutKanban } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { listApplications } from "@/db/applications";
import { stageOf } from "@/lib/application-stage";
import { getSession } from "@/lib/auth";
import { shortDateText } from "@/lib/job-text";
import { dateInWib, daysBetween } from "@/lib/wib";
import { Board } from "./board";

export const metadata: Metadata = { title: "Lamaran saya" };

export default async function ApplicationsPage() {
  const login = await getSession();
  const applications = login ? await listApplications(login.user.id) : [];
  const today = dateInWib(new Date());

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        Lamaran saya
      </h1>
      <p className="mt-1.5 mb-6 text-ink-muted">
        {login
          ? "Geser kartu ke kolom lain kalau statusnya berubah."
          : "Pantau semua lamaranmu dalam satu papan."}
      </p>
      {login ? (
        <Board
          applications={applications.map(
            ({ status, interviewStep, changedAt, ...application }) => {
              const changedOn = dateInWib(changedAt);
              return {
                ...application,
                stage: stageOf({ status, interviewStep }),
                changedOn: shortDateText(changedOn),
                daysAgo: daysBetween(changedOn, today),
              };
            },
          )}
        />
      ) : (
        <EmptyState
          icon={<IconLayoutKanban size={30} aria-hidden />}
          title="Masuk untuk memantau lamaranmu"
          text="Tandai lowongan yang sudah kamu lamar, lalu ikuti dari interview sampai offer."
        >
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
            >
              Lihat lowongan
            </Link>
            <Link
              href="/masuk?kembali=/lamaran"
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
