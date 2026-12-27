import { IconCalendar, IconClock, IconMapPin } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import type { ListedJob } from "@/db/jobs";
import { Link } from "@/i18n/navigation";
import {
  dateText,
  getMarker,
  locationText,
  postedText,
  termsText,
} from "@/lib/job-text";
import { CompanyLogo } from "./company-logo";

const SHOWN_SKILLS = 2;

export function JobCard({ job, now }: { job: ListedJob; now: Date }) {
  const t = useTranslations("JobCard");
  const locale = useLocale();
  const location = locationText(job, t);
  const marker = getMarker(job, now);
  const hiddenSkills = job.skills.length - SHOWN_SKILLS;

  return (
    <article className="relative flex h-full flex-col justify-between rounded-card border border-line bg-panel outline-ink outline-offset-2 has-[a:focus-visible]:outline-2">
      <div className="flex flex-col gap-3 px-5 pt-5 pb-[18px]">
        <div className="flex gap-3.5">
          <CompanyLogo name={job.companyName} path={job.companyLogoPath} />
          <div className="min-w-0 flex-1 break-words">
            <h2 className="line-clamp-3 text-subtitle">
              <Link
                href={`/lowongan/${job.slug}`}
                prefetch={false}
                className="outline-none! after:absolute after:inset-0"
              >
                {job.title}
              </Link>
            </h2>
            <p className="mt-0.5 text-ink-muted">{job.companyName}</p>
          </div>
        </div>
        <div className="flex gap-2.5">
          <IconMapPin
            size={20}
            aria-hidden
            className="mt-0.5 shrink-0 text-stone-dark"
          />
          <p className="flex flex-wrap gap-x-2.5">
            {location.place}
            <span className="text-ink-muted">({location.mode})</span>
          </p>
        </div>
        <div className="flex gap-2.5">
          <IconCalendar
            size={20}
            aria-hidden
            className="mt-0.5 shrink-0 text-stone-dark"
          />
          <p>{termsText(job, t, locale)}</p>
        </div>
        {job.skills.length > 0 && (
          <ul className="flex flex-wrap items-center gap-2 pt-1 text-ink-muted text-small">
            {job.skills.slice(0, SHOWN_SKILLS).map((skill) => (
              <li
                key={skill}
                className="rounded-pill border border-stone px-3 py-1"
              >
                {skill}
              </li>
            ))}
            {hiddenSkills > 0 && (
              <li>{t("moreSkills", { count: hiddenSkills })}</li>
            )}
          </ul>
        )}
      </div>
      <div className="flex items-center gap-2 border-line border-t px-5 py-3 text-ink-muted text-small">
        <IconClock size={20} aria-hidden className="shrink-0 text-stone-dark" />
        <p className="flex-1">{postedText(job.publishedAt, now, t)}</p>
        {marker?.kind === "closingSoon" && (
          <p className="font-bold text-danger">
            {t("closingSoon", { days: marker.days })}
          </p>
        )}
        {marker?.kind === "new" && (
          <p className="font-bold text-ink">{t("new")}</p>
        )}
        {marker?.kind === "closesOn" && (
          <p>{t("closesOn", { date: dateText(marker.date, locale) })}</p>
        )}
      </div>
    </article>
  );
}
