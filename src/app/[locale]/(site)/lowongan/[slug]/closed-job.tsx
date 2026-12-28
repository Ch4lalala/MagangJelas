import { IconClock } from "@tabler/icons-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { JobCard } from "@/components/job-card";
import { type JobDetail, listSimilarOpenJobs } from "@/db/jobs";
import { Link } from "@/i18n/navigation";
import { dateText } from "@/lib/job-text";
import { dateInWib } from "@/lib/wib";

export async function ClosedJob({ job }: { job: JobDetail }) {
  const t = await getTranslations("JobDetail");
  const locale = await getLocale();
  const otherJobs = await listSimilarOpenJobs(job);
  const now = new Date();
  const names = { title: job.title, company: job.companyName };
  const closedThisYear =
    job.closesAt?.slice(0, 4) === dateInWib(now).slice(0, 4);

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <EmptyState
        titleAs="h1"
        compact
        icon={<IconClock size={30} aria-hidden className="text-stone-dark" />}
        title={t("closed")}
        text={
          job.closesAt
            ? t("closedOn", {
                ...names,
                date: dateText(
                  job.closesAt,
                  locale,
                  closedThisYear ? undefined : "numeric",
                ),
              })
            : t("closedWithoutDate", names)
        }
      >
        <Link
          href="/"
          className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
        >
          {t("seeAllJobs")}
        </Link>
      </EmptyState>
      {otherJobs.length > 0 && (
        <>
          <h2 className="mt-6 mb-4 text-subtitle">{t("otherJobs")}</h2>
          <ul className="grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
            {otherJobs.map((otherJob) => (
              <li key={otherJob.id} className="min-w-0">
                <JobCard job={otherJob} now={now} />
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
