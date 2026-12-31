import { IconClock } from "@tabler/icons-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { JobCard } from "@/components/job-card";
import { SaveJob } from "@/components/save-job";
import { type JobDetail, listSimilarOpenJobs } from "@/db/jobs";
import { listOwnedSkills } from "@/db/profile";
import { getUser } from "@/lib/auth";
import { closedDateText } from "@/lib/job-text";

export async function ClosedJob({ job }: { job: JobDetail }) {
  const user = await getUser();
  const [otherJobs, ownedSkills] = await Promise.all([
    listSimilarOpenJobs(job),
    user ? listOwnedSkills(user.id) : undefined,
  ]);
  const now = new Date();
  const name = `${job.title} di ${job.companyName}`;

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <EmptyState
        titleAs="h1"
        compact
        icon={<IconClock size={30} aria-hidden className="text-stone-dark" />}
        title="Lowongan ini sudah tutup"
        text={
          job.closesAt
            ? `${name} ditutup ${closedDateText(job.closesAt, now)}.`
            : `${name} sudah tidak dibuka.`
        }
      >
        <Link
          href="/"
          className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
        >
          Lihat semua lowongan
        </Link>
      </EmptyState>
      {otherJobs.length > 0 && (
        <>
          <h2 className="mt-6 mb-4 text-subtitle">
            Lowongan lain yang masih buka
          </h2>
          <ul className="grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
            {otherJobs.map((otherJob) => (
              <li key={otherJob.id} className="min-w-0">
                <JobCard job={otherJob} now={now} ownedSkills={ownedSkills}>
                  <SaveJob job={otherJob} />
                </JobCard>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
