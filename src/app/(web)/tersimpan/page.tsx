import { IconBookmark } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { JobCard } from "@/components/job-card";
import { SaveJob } from "@/components/save-job";
import { listOwnedSkills } from "@/db/profile";
import { listSavedJobs } from "@/db/saved-jobs";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Tersimpan",
  robots: { index: false },
};

export default async function SavedJobsPage() {
  const login = await getSession();
  const [savedJobs, ownedSkills] = login
    ? await Promise.all([
        listSavedJobs(login.user.id),
        listOwnedSkills(login.user.id),
      ])
    : [[]];
  const groups = [
    { title: null, jobs: savedJobs.filter((job) => job.isOpen) },
    { title: "Sudah tutup", jobs: savedJobs.filter((job) => !job.isOpen) },
  ];
  const now = new Date();

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        Tersimpan
      </h1>
      <p className="mt-2.5 mb-7 text-ink-muted">
        {savedJobs.length > 0
          ? "Yang paling cepat tutup ada di atas."
          : "Lowongan yang menarik, dikumpulkan di satu tempat."}
      </p>
      {savedJobs.length === 0 && (
        <EmptyState
          icon={<IconBookmark size={30} aria-hidden />}
          title={
            login ? "Belum ada yang disimpan" : "Masuk untuk menyimpan lowongan"
          }
          text={
            login
              ? "Tekan ikon simpan di kartu lowongan. Nanti muncul di sini, yang paling cepat tutup di atas."
              : "Simpan yang menarik dulu, lamar nanti. Bisa dibuka dari perangkat mana pun."
          }
        >
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className={`flex h-12 items-center rounded-control px-5 font-bold ${login ? "bg-ink text-panel" : "border-[1.5px] border-ink"}`}
            >
              Lihat lowongan
            </Link>
            {!login && (
              <Link
                href="/masuk?kembali=/tersimpan"
                className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
              >
                Masuk atau daftar
              </Link>
            )}
          </div>
        </EmptyState>
      )}
      {groups.map(
        ({ title, jobs }) =>
          jobs.length > 0 && (
            <section key={title}>
              {title && <h2 className="my-4 text-subtitle">{title}</h2>}
              <ul className="grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
                {jobs.map((job) => (
                  <li key={job.id} className="min-w-0">
                    <JobCard
                      job={job}
                      now={now}
                      isClosed={!job.isOpen}
                      ownedSkills={ownedSkills}
                    >
                      <SaveJob job={job} />
                    </JobCard>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </main>
  );
}
