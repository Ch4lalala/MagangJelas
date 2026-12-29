import Link from "next/link";
import { CompanyLogo } from "@/components/company-logo";
import type { companies, jobs } from "@/db/schema";
import { isOnLinkedIn } from "@/lib/job-input";
import { workModeText } from "@/lib/job-text";

type JobWithCompany = {
  job: typeof jobs.$inferSelect;
  company: typeof companies.$inferSelect;
};

const placeText = ({ job, company }: JobWithCompany) =>
  `${company.name}, ${job.city ?? workModeText[job.workMode]}`;

export function ReviewList({
  title,
  path,
  items,
  selectedId,
}: {
  title: string;
  path: string;
  items: (JobWithCompany & { note: string })[];
  selectedId: number;
}) {
  return (
    <section className="flex flex-col gap-4 lg:w-[400px] lg:shrink-0">
      <h1 className="text-title">{title}</h1>
      <ul className="border-ink border-t-3 bg-panel pt-[3px]">
        {items.map((item) => (
          <li key={item.job.id} className="border-line border-b">
            <Link
              href={`${path}?lowongan=${item.job.id}`}
              aria-current={item.job.id === selectedId || undefined}
              className="group flex flex-col gap-0.5 wrap-anywhere px-[18px] py-3.5 text-small hover:bg-page aria-[current]:bg-ink aria-[current]:text-panel"
            >
              <strong className="text-body">{item.job.title}</strong>
              <span className="text-ink-muted group-aria-[current]:text-panel">
                {placeText(item)}
              </span>
              <span>{item.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ReviewedJob({
  job,
  company,
  note,
  canChangeLogo,
}: JobWithCompany & { note?: string; canChangeLogo?: boolean }) {
  return (
    <div className="flex items-center gap-4 sm:gap-6">
      <CompanyLogo name={company.name} path={company.logoPath} size={78} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 wrap-anywhere">
        <h2 className="text-title">{job.title}</h2>
        <p className="text-ink-muted">
          {placeText({ job, company })}
          {note && `. ${note}`}
        </p>
        <div className="-my-2.5 flex flex-wrap gap-x-5">
          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 font-bold underline"
          >
            {isOnLinkedIn(job.sourceUrl)
              ? "Buka di LinkedIn"
              : "Buka halaman aslinya"}
            <span className="sr-only">(terbuka di tab baru)</span>
          </a>
          {canChangeLogo && (
            <Link
              href={`/admin/perusahaan/${company.id}${job.status === "pending" ? `?lowongan=${job.id}` : ""}#logo`}
              className="py-2.5 font-bold underline"
            >
              Ganti logo
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
