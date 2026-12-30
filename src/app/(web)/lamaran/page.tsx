import { IconLayoutKanban } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { listActivityEvents, listApplications } from "@/db/applications";
import { stageOf } from "@/lib/application-stage";
import { getSession } from "@/lib/auth";
import { shortDateText } from "@/lib/job-text";
import { addDays, dateInWib, daysBetween } from "@/lib/wib";
import { ActivityGrid } from "./activity";
import { Board } from "./board";
import { Journey } from "./journey";

export const metadata: Metadata = { title: "Lamaran saya" };

async function Applications({ userId }: { userId: string }) {
  const today = dateInWib(new Date());
  const daysSinceMonday = (new Date(today).getUTCDay() + 6) % 7;
  const firstDay = addDays(today, -daysSinceMonday - 52 * 7);
  const [rows, events] = await Promise.all([
    listApplications(userId),
    listActivityEvents(userId, new Date(`${firstDay}T00:00:00+07:00`)),
  ]);
  const applications = rows.map(
    ({
      status,
      interviewStep,
      appliedAt,
      changedAt,
      repliedAt,
      ...application
    }) => {
      const appliedOn = dateInWib(appliedAt);
      const changedOn = dateInWib(changedAt);
      return {
        ...application,
        stage: stageOf({ status, interviewStep }),
        appliedOn,
        changedOn: shortDateText(changedOn),
        daysAgo: daysBetween(changedOn, today),
        daysToReply:
          status === "applied"
            ? null
            : daysBetween(appliedOn, dateInWib(repliedAt)),
      };
    },
  );
  const activities = [
    ...applications
      .filter(({ appliedOn }) => appliedOn >= firstDay)
      .map(
        ({
          slug,
          title,
          companyName,
          companyLogoPath,
          isPublished,
          appliedOn,
        }) => ({
          kind: "applied" as const,
          date: appliedOn,
          slug,
          title,
          companyName,
          companyLogoPath,
          isPublished,
        }),
      ),
    ...events.map(({ createdAt, ...event }) => ({
      ...event,
      date: dateInWib(createdAt),
    })),
  ];

  return (
    <>
      <Board applications={applications} />
      <ActivityGrid firstDay={firstDay} today={today} activities={activities} />
      <Journey applications={applications} />
    </>
  );
}

export default async function ApplicationsPage() {
  const login = await getSession();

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
        <Applications userId={login.user.id} />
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
