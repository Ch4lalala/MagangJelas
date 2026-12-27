import {
  IconApps,
  IconBuilding,
  IconCalendar,
  IconCash,
  IconClock,
  IconExternalLink,
  IconMapPin,
} from "@tabler/icons-react";
import {
  NextIntlClientProvider,
  useLocale,
  useMessages,
  useTranslations,
} from "next-intl";
import { CompanyLogo } from "@/components/company-logo";
import type { JobDetail } from "@/db/jobs";
import { reportReason } from "@/db/schema";
import { Link } from "@/i18n/navigation";
import {
  dateText,
  durationText,
  getMarker,
  locationText,
  payText,
} from "@/lib/job-text";
import { MAX_NOTE_LENGTH } from "@/lib/report-limit";
import { dateInWib, daysBetween } from "@/lib/wib";
import { Description } from "./description";
import { Report } from "./report";

export function OpenJob({
  job,
  showOriginal,
}: {
  job: JobDetail;
  showOriginal: boolean;
}) {
  const t = useTranslations("JobDetail");
  const tCard = useTranslations("JobCard");
  const locale = useLocale();
  const { Report: reportMessages } = useMessages();
  const now = new Date();
  const marker = getMarker(job, now);
  const location = locationText(job, tCard);

  const [translation, original] =
    job.sourceLanguage === "en"
      ? [job.descriptionId, job.descriptionEn]
      : [job.descriptionEn, job.descriptionId];
  const isForeign = job.sourceLanguage !== locale;
  const isTranslated = isForeign && translation !== null && !showOriginal;
  const description = isTranslated ? translation : original;
  const companyDescription =
    locale === "en" ? job.companyDescriptionEn : job.companyDescriptionId;

  const source =
    job.sourceName === job.companyName
      ? t("careersPage", { company: job.companyName })
      : job.sourceName;
  const keyInfo = [
    { Icon: IconMapPin, text: location.place },
    { Icon: IconBuilding, text: location.mode },
    { Icon: IconCalendar, text: durationText(job, tCard) ?? t("noDuration") },
    {
      Icon: IconCash,
      text: payText(job, tCard, locale, "payPeriodLong") ?? tCard("paid"),
    },
    {
      Icon: IconClock,
      text: job.closesAt
        ? t("closes", {
            date: dateText(job.closesAt, locale),
            days: daysBetween(dateInWib(now), job.closesAt),
          })
        : t("noClosingDate"),
      isUrgent: marker?.kind === "closingSoon",
    },
    {
      Icon: IconApps,
      text: t(`applyVia.${job.applyVia}`, { source: job.sourceName }),
    },
  ];

  return (
    <main className="flex-1 px-4 pt-4 pb-16 lg:px-10">
      <Link href="/" className="inline-block py-3 font-bold underline">
        {t("allJobs")}
      </Link>
      <article className="mt-2 flex flex-col gap-8 wrap-anywhere rounded-card border border-line bg-panel px-5 pt-6 pb-8 lg:px-10 lg:pt-9">
        <div className="flex flex-col gap-x-6 gap-y-4 border-line border-b pb-8 sm:flex-row">
          <CompanyLogo
            name={job.companyName}
            path={job.companyLogoPath}
            large
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-[32px]/9 font-extrabold tracking-tight">
              {job.title}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-ink-muted">
              {job.companyName}
              {marker?.kind === "new" && (
                <span className="rounded-sm bg-page px-2 py-1 font-bold text-ink text-small">
                  {tCard("new")}
                </span>
              )}
            </p>
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener"
              className="mt-5 inline-flex h-12 items-center gap-2.5 rounded-control bg-ink pr-[22px] pl-5 font-bold text-panel"
            >
              <IconExternalLink size={20} aria-hidden />
              {t("apply")}
              <span className="sr-only">{t("newTab")}</span>
            </a>
          </div>
        </div>

        <section>
          <h2 className="text-subtitle">{t("keyInfo")}</h2>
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

        <div className="flex flex-col gap-7">
          {description ? (
            <>
              {isForeign && (
                <p className="flex flex-wrap gap-x-2 text-ink-muted text-small">
                  {t(isTranslated ? "translated" : "original")}
                  {translation !== null && (
                    <Link
                      href={{
                        pathname: `/lowongan/${job.slug}`,
                        query: isTranslated ? { teks: "asli" } : {},
                      }}
                      scroll={false}
                      className="-my-3 py-3 font-bold text-ink underline"
                    >
                      {t(isTranslated ? "showOriginal" : "showTranslation")}
                    </Link>
                  )}
                </p>
              )}
              <Description
                text={description}
                lang={isTranslated ? locale : job.sourceLanguage}
              />
            </>
          ) : (
            <p>
              <a
                href={job.sourceUrl}
                className="-my-3 py-3 font-bold underline"
              >
                {t("readAtSource", { source })}
              </a>
            </p>
          )}
          {job.skills.length > 0 && (
            <section>
              <h2 className="text-subtitle">{t("skills")}</h2>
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
          {(companyDescription || job.companyWebsiteUrl) && (
            <section className="flex flex-col items-start gap-2.5">
              <h2 className="text-subtitle">
                {t("about", { company: job.companyName })}
              </h2>
              {companyDescription && <p>{companyDescription}</p>}
              {job.companyWebsiteUrl && (
                <a
                  href={job.companyWebsiteUrl}
                  className="-my-3 py-3 font-bold underline"
                >
                  {t("website")}
                </a>
              )}
            </section>
          )}
        </div>

        <div className="flex flex-wrap justify-between gap-4 border-line border-t pt-5">
          <p className="text-ink-muted">
            {t.rich("source", {
              source,
              date: dateText(dateInWib(job.lastCheckedAt), locale, "numeric"),
              link: (chunks) => (
                <a href={job.sourceUrl} className="-my-3 py-3 underline">
                  {chunks}
                </a>
              ),
            })}
          </p>
          <NextIntlClientProvider messages={{ Report: reportMessages }}>
            <Report
              slug={job.slug}
              jobName={`${job.title}, ${job.companyName}`}
              reasons={reportReason.enumValues}
              maxNoteLength={MAX_NOTE_LENGTH}
            />
          </NextIntlClientProvider>
        </div>
      </article>
    </main>
  );
}
