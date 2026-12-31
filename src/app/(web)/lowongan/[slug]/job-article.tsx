import {
  IconApps,
  IconBuilding,
  IconCalendar,
  IconCash,
  IconChevronDown,
  IconClock,
  IconExternalLink,
  IconMail,
  IconMapPin,
} from "@tabler/icons-react";
import Link from "next/link";
import { CompanyLogo } from "@/components/company-logo";
import { Description } from "@/components/description";
import { LoginLink } from "@/components/login-dialog";
import { SaveJob } from "@/components/save-job";
import type { getApplication } from "@/db/applications";
import type { JobDetail } from "@/db/jobs";
import { reportReason } from "@/db/schema";
import { stageOf, stageText } from "@/lib/application-stage";
import { isGoogleReady } from "@/lib/auth";
import {
  closedDateText,
  dateText,
  daysLeftText,
  durationText,
  getMarker,
  gmailLink,
  locationText,
  mailtoLink,
  payText,
} from "@/lib/job-text";
import { MAX_NOTE_LENGTH } from "@/lib/report-limit";
import { dateInWib, daysBetween } from "@/lib/wib";
import { StatusMenu } from "../../lamaran/status-menu";
import { ApplyLink, MarkApplied } from "./application";
import { CopyAddress } from "./copy-address";
import { Report } from "./report";

type Application = NonNullable<Awaited<ReturnType<typeof getApplication>>>;

const applyButton =
  "h-12 items-center gap-2.5 rounded-control bg-ink pr-[22px] pl-5 font-bold text-panel";
const appliedButton =
  "h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold";

function EmailApply({
  address,
  subject,
  isApplied,
}: {
  address: string;
  subject: string;
  isApplied: boolean;
}) {
  const mailto = mailtoLink(address, subject);
  const buttonStyle = isApplied ? appliedButton : applyButton;
  const label = isApplied ? (
    "Kirim email lagi"
  ) : (
    <>
      <IconMail size={20} aria-hidden />
      Lamar lewat email
    </>
  );
  return (
    <>
      <ApplyLink
        href={gmailLink(address, subject)}
        target="_blank"
        rel="noopener"
        className={`${buttonStyle} inline-flex pointer-coarse:hidden`}
      >
        {label}
        <span className="sr-only">(Gmail terbuka di tab baru)</span>
      </ApplyLink>
      {/* Di browser HP, tautan Gmail tidak membuka halaman tulis */}
      <ApplyLink
        href={mailto}
        className={`${buttonStyle} hidden pointer-coarse:inline-flex`}
      >
        {label}
      </ApplyLink>
      <div className="mt-5 flex basis-full flex-wrap gap-x-4 gap-y-1">
        <p className="min-w-0">{address}</p>
        <CopyAddress address={address} />
        <ApplyLink href={mailto} className="-my-3 py-3 font-bold underline">
          Pakai aplikasi lain
        </ApplyLink>
      </div>
      <p className="mt-1 basis-full text-ink-muted">
        Lampirkan CV-mu sebelum mengirim.
      </p>
    </>
  );
}

function ApplyButton({
  job,
  isLoggedIn,
  isApplied,
}: {
  job: JobDetail;
  isLoggedIn: boolean;
  isApplied: boolean;
}) {
  const isByEmail = job.applyEmail && job.applySubject;
  if (!isLoggedIn) {
    const Icon = isByEmail ? IconMail : IconExternalLink;
    return (
      <LoginLink
        title="Masuk untuk melamar"
        text="Setelah masuk, kamu kembali ke lowongan ini dan bisa langsung melamar. Lamaranmu juga bisa dipantau."
        query={`?${new URLSearchParams({ kembali: `/lowongan/${job.slug}` })}`}
        hasGoogle={isGoogleReady}
        className={`${applyButton} inline-flex`}
      >
        <Icon size={20} aria-hidden />
        {isByEmail ? "Lamar lewat email" : "Lamar sekarang"}
      </LoginLink>
    );
  }
  if (job.applyEmail && job.applySubject) {
    return (
      <EmailApply
        address={job.applyEmail}
        subject={job.applySubject}
        isApplied={isApplied}
      />
    );
  }
  return (
    <ApplyLink
      href={job.applyUrl}
      target="_blank"
      rel="noopener"
      className={`${isApplied ? appliedButton : applyButton} inline-flex`}
    >
      {isApplied ? (
        "Buka halaman lamaran"
      ) : (
        <>
          <IconExternalLink size={20} aria-hidden />
          Lamar sekarang
        </>
      )}
      <span className="sr-only">(terbuka di tab baru)</span>
    </ApplyLink>
  );
}

function ApplicationStatus({
  job,
  isLoggedIn,
  application,
}: {
  job: JobDetail;
  isLoggedIn: boolean;
  application?: Application;
}) {
  if (isLoggedIn && !application) {
    return <MarkApplied slug={job.slug} companyName={job.companyName} />;
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-card border border-stone py-4 pr-4 pl-5">
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-bold">Status lamaran</p>
        {application && (
          <p className="mt-0.5 text-ink-muted">
            Kamu melamar pada{" "}
            {dateText(dateInWib(application.appliedAt), "numeric")}.
          </p>
        )}
      </div>
      {application ? (
        <>
          <Link href="/lamaran" className="-my-3 py-3 font-bold underline">
            Lihat di Lamaran saya
          </Link>
          <StatusMenu
            application={{
              id: application.id,
              slug: job.slug,
              title: job.title,
              stage: stageOf(application),
            }}
            className="flex h-[38px] cursor-pointer items-center gap-2 rounded-control bg-cream px-[15px] font-bold text-small pointer-coarse:h-11"
          >
            {stageText[stageOf(application)]}
            <IconChevronDown size={18} aria-hidden />
          </StatusMenu>
        </>
      ) : (
        <LoginLink
          title="Masuk untuk menandai lamaran"
          text={`Setelah masuk, ${job.title} langsung ditandai sudah dilamar.`}
          query={`?${new URLSearchParams({ lamar: job.slug, kembali: `/lowongan/${job.slug}` })}`}
          hasGoogle={isGoogleReady}
          className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
        >
          Tandai sudah melamar
        </LoginLink>
      )}
    </div>
  );
}

export function JobArticle({
  job,
  showOriginal,
  isLoggedIn,
  application,
}: {
  job: JobDetail;
  showOriginal: boolean;
  isLoggedIn: boolean;
  application?: Application;
}) {
  const now = new Date();
  const marker = getMarker(job, now);
  const location = locationText(job);

  const closingText = job.closesAt
    ? `Tutup ${dateText(job.closesAt)}, ${daysLeftText(daysBetween(dateInWib(now), job.closesAt))}`
    : "Tanggal tutup belum ditulis";
  const closedText = job.closesAt
    ? `Ditutup ${closedDateText(job.closesAt, now)}`
    : "Sudah tidak dibuka";

  const isTranslated = job.descriptionOriginal !== null && !showOriginal;
  const description = isTranslated
    ? job.description
    : (job.descriptionOriginal ?? job.description);

  const source =
    job.sourceName === job.companyName
      ? `Karier ${job.companyName}`
      : job.sourceName;
  const keyInfo = [
    { Icon: IconMapPin, text: location.place },
    { Icon: IconBuilding, text: location.mode },
    {
      Icon: IconCalendar,
      text: durationText(job) ?? "Lama magang belum ditulis",
    },
    {
      Icon: IconCash,
      text: payText(job, "long") ?? "Dibayar",
    },
    {
      Icon: IconClock,
      text: job.isOpen ? closingText : closedText,
      isUrgent: marker?.kind === "closingSoon",
    },
    {
      Icon: IconApps,
      text: `Lamar lewat ${{ company: "web perusahaan", job_board: job.sourceName, email: "email" }[job.applyVia]}`,
    },
  ];

  return (
    <main className="flex-1 px-4 pt-4 pb-16 lg:px-10">
      <Link href="/" className="inline-block py-3 font-bold underline">
        Semua lowongan
      </Link>
      <article className="mt-2 flex flex-col gap-8 wrap-anywhere rounded-card border border-line bg-panel px-5 pt-6 pb-8 lg:px-10 lg:pt-9">
        <div className="flex flex-col gap-x-6 gap-y-4 border-line border-b pb-8 sm:flex-row">
          <CompanyLogo
            name={job.companyName}
            path={job.companyLogoPath}
            size={88}
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-[32px]/9 font-extrabold tracking-tight">
              {job.title}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-ink-muted">
              {job.companyName}
              {(!job.isOpen || marker?.kind === "new") && (
                <span className="rounded-sm bg-page px-2 py-1 font-bold text-ink text-small">
                  {job.isOpen ? "Baru" : "Sudah tutup"}
                </span>
              )}
            </p>
            {job.isOpen ? (
              <div className="mt-5 flex flex-wrap gap-x-3">
                <SaveJob job={job} isOutlined />
                <ApplyButton
                  job={job}
                  isLoggedIn={isLoggedIn}
                  isApplied={Boolean(application)}
                />
              </div>
            ) : (
              <p className="mt-5 text-ink-muted">
                Isinya tetap bisa kamu baca karena kamu sudah melamar.
              </p>
            )}
          </div>
        </div>

        <section>
          <h2 className="text-subtitle">Info penting</h2>
          <ul className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
            {keyInfo.map(({ Icon, text, isUrgent }) => (
              <li key={text} className="flex gap-3">
                <Icon
                  size={20}
                  aria-hidden
                  className="mt-0.5 shrink-0 text-stone-dark"
                />
                <p
                  className={`min-w-0 first-letter:uppercase ${isUrgent ? "font-bold text-danger" : ""}`}
                >
                  {text}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <ApplicationStatus
          job={job}
          isLoggedIn={isLoggedIn}
          application={application}
        />

        <div className="flex flex-col gap-7">
          {description && (
            <>
              {job.descriptionOriginal && (
                <p className="flex flex-wrap gap-x-2 text-ink-muted text-small">
                  {isTranslated
                    ? "Diterjemahkan dari bahasa Inggris."
                    : "Teks asli dalam bahasa Inggris."}
                  <Link
                    href={`/lowongan/${job.slug}${isTranslated ? "?teks=asli" : ""}`}
                    scroll={false}
                    className="-my-3 py-3 font-bold text-ink underline"
                  >
                    {isTranslated ? "Lihat teks asli" : "Lihat terjemahan"}
                  </Link>
                </p>
              )}
              <Description
                text={description}
                lang={isTranslated ? "id" : job.sourceLanguage}
              />
            </>
          )}
          {job.skills.length > 0 && (
            <section>
              <h2 className="text-subtitle">Keahlian yang dibutuhkan</h2>
              <ul className="mt-3 flex flex-wrap gap-2 text-ink-muted text-small">
                {job.skills.map((skill) => (
                  <li
                    key={skill}
                    className="min-w-0 rounded-pill border border-stone px-3 py-1"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!description && (
            <p>
              <a
                href={job.sourceUrl}
                className="-my-3 py-3 font-bold underline"
              >
                Baca penjelasan lengkap di {source}
              </a>
            </p>
          )}
          {(job.companyDescription || job.companyWebsiteUrl) && (
            <section className="flex flex-col items-start gap-2.5">
              <h2 className="text-subtitle">Tentang {job.companyName}</h2>
              {job.companyDescription && <p>{job.companyDescription}</p>}
              {job.companyWebsiteUrl && (
                <a
                  href={job.companyWebsiteUrl}
                  className="-my-3 py-3 font-bold underline"
                >
                  Buka situs perusahaan
                </a>
              )}
            </section>
          )}
        </div>

        <div className="flex flex-wrap justify-between gap-4 border-line border-t pt-5">
          <p className="text-ink-muted">
            Sumber:{" "}
            <a href={job.sourceUrl} className="-my-3 py-3 underline">
              {source}
            </a>
            . Terakhir dicek {dateText(dateInWib(job.lastCheckedAt), "numeric")}
            .
          </p>
          {job.isOpen && (
            <Report
              slug={job.slug}
              jobName={`${job.title}, ${job.companyName}`}
              reasons={reportReason.enumValues}
              maxNoteLength={MAX_NOTE_LENGTH}
            />
          )}
        </div>
      </article>
    </main>
  );
}
