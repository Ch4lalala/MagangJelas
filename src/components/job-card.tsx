import {
  IconCalendar,
  IconCash,
  IconClock,
  IconMapPin,
} from "@tabler/icons-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ListedJob } from "@/db/jobs";
import {
  agoText,
  dateText,
  daysLeftText,
  durationText,
  getMarker,
  locationText,
  termsText,
} from "@/lib/job-text";
import { dateInWib } from "@/lib/wib";
import { CompanyLogo } from "./company-logo";

const SHOWN_SKILLS = 2;

export function JobCard({
  job,
  now,
  isClosed,
  ownedSkills = [],
  children,
}: {
  job: ListedJob;
  now: Date;
  isClosed?: boolean;
  ownedSkills?: string[];
  children?: ReactNode;
}) {
  const location = locationText(job);
  const marker = getMarker(job, now);
  const TermsIcon = durationText(job) ? IconCalendar : IconCash;
  // Yang dimiliki didahulukan, supaya terlihat walaupun hanya dua yang tampil
  const isOwned = (skill: string) => ownedSkills.includes(skill);
  const skills = [
    ...job.skills.filter(isOwned),
    ...job.skills.filter((skill) => !isOwned(skill)),
  ];
  const hiddenSkills = job.skills.length - SHOWN_SKILLS;

  return (
    <article
      className={`relative flex h-full flex-col justify-between rounded-card border border-line bg-panel outline-ink outline-offset-2 has-[h2_a:focus-visible]:outline-2 ${isClosed ? "opacity-60" : ""}`}
    >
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
          {children}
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
          <TermsIcon
            size={20}
            aria-hidden
            className="mt-0.5 shrink-0 text-stone-dark"
          />
          <p>{termsText(job)}</p>
        </div>
        {job.skills.length > 0 && (
          <ul className="flex flex-wrap items-center gap-2 pt-1 text-ink-muted text-small">
            {skills.slice(0, SHOWN_SKILLS).map((skill) => (
              <li
                key={skill}
                className={`rounded-pill border px-3 py-1 ${isOwned(skill) ? "border-cream bg-cream text-ink" : "border-stone"}`}
              >
                {skill}
                {isOwned(skill) && (
                  <span className="sr-only"> (ada di profilmu)</span>
                )}
              </li>
            ))}
            {hiddenSkills > 0 && <li>+{hiddenSkills} lagi</li>}
          </ul>
        )}
      </div>
      <div className="flex items-center gap-2 border-line border-t px-5 py-3 text-ink-muted text-small">
        <IconClock size={20} aria-hidden className="shrink-0 text-stone-dark" />
        <p className="flex-1">
          Tayang{" "}
          {isClosed
            ? dateText(dateInWib(job.postedAt))
            : agoText(job.postedAt, now)}
        </p>
        {marker?.kind === "closingSoon" && (
          <p className="font-bold text-danger">
            Tutup {daysLeftText(marker.days)}
          </p>
        )}
        {marker?.kind === "new" && <p className="font-bold text-ink">Baru</p>}
        {marker?.kind === "closesOn" && <p>Tutup {dateText(marker.date)}</p>}
      </div>
    </article>
  );
}
