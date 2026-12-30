import { IconChecks } from "@tabler/icons-react";
import Link from "next/link";
import { Description } from "@/components/description";
import { EmptyState } from "@/components/empty-state";
import { listMissingJobs, listPendingJobs } from "@/db/admin";
import { requireAdmin } from "@/lib/auth";
import { isOnCompanySite, isOnLinkedIn } from "@/lib/job-input";
import { checkRules, mentionsFee, type Rule } from "@/lib/job-rules";
import { fullSiteOf } from "@/lib/site-of";
import { AdminHeader } from "./admin-header";
import { buttonStyle } from "./fields";
import { MissingActions } from "./missing-actions";
import { ReviewForm } from "./review-form";
import { ReviewedJob, ReviewList } from "./review-list";

type QueueItem = Awaited<ReturnType<typeof listPendingJobs>>[number];

const statusText = {
  passed: "Lolos",
  check: "Perlu dicek",
  broken: "Melanggar",
};

function summarize(rules: Rule[]) {
  const broken = rules.filter(({ status }) => status === "broken");
  if (broken.length > 0) {
    return `Melanggar ${broken.map(({ code }) => code).join(" dan ")}`;
  }
  const unsure = rules.filter(({ status }) => status === "check").length;
  return unsure > 0 ? `${unsure} perlu dicek` : "Semua aturan lolos";
}

function sourceText({ job }: QueueItem) {
  if (isOnLinkedIn(job.sourceUrl)) {
    return job.foundVia ? "Hanya di LinkedIn" : "LinkedIn, manual";
  }
  if (job.foundVia === "linkedin")
    return "LinkedIn, dibaca dari situs resminya";
  if (job.foundVia === "web_search") return "Pencarian web";
  const source = isOnCompanySite(job) ? "Halaman karier" : job.sourceName;
  return `${source}, ${job.foundVia ? "otomatis" : "manual"}`;
}

function noteOf(item: QueueItem, rules: Rule[]) {
  if (item.job.missingSince) return "Mungkin sudah tutup";
  const summary =
    item.job.foundVia && isOnLinkedIn(item.job.sourceUrl)
      ? "Perlu kamu buka dulu"
      : summarize(rules);
  return [
    sourceText(item),
    ...(item.company.status === "new" ? ["Perusahaan baru"] : []),
    summary,
  ].join(". ");
}

export default async function QueuePage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const { lowongan, teks } = await searchParams;
  const now = new Date();
  const [pending, missing] = await Promise.all([
    listPendingJobs(),
    listMissingJobs(),
  ]);
  const items = [...pending, ...missing].map((item) => ({
    ...item,
    rules: checkRules(item.job, now),
  }));
  const selected =
    items.find(({ job }) => String(job.id) === lowongan) ?? items[0];

  return (
    <>
      <AdminHeader current="/admin" />
      <main className="flex flex-col gap-8 px-4 py-8 lg:flex-row lg:items-start lg:px-10">
        {selected ? (
          <>
            <ReviewList
              title={`${items.length.toLocaleString("id")} lowongan menunggu`}
              path="/admin"
              items={items.map(({ rules, ...item }) => ({
                ...item,
                note: noteOf(item, rules),
              }))}
              selectedId={selected.job.id}
            />
            {selected.job.status === "pending" ? (
              <Review {...selected} showOriginal={teks === "asli"} />
            ) : (
              <section className="flex min-w-0 flex-1 flex-col gap-5">
                <ReviewedJob {...selected} note="Masih tampil di web" />
                <MissingActions key={selected.job.id} jobId={selected.job.id} />
              </section>
            )}
          </>
        ) : (
          <div className="flex-1">
            <EmptyState
              titleAs="h1"
              icon={<IconChecks size={30} aria-hidden />}
              title="Tidak ada lowongan yang menunggu"
              text="Tambahkan lowongan, lalu periksa di sini sebelum tampil."
            >
              <Link href="/admin/tambah" className={buttonStyle.main}>
                Tambah lowongan
              </Link>
            </EmptyState>
          </div>
        )}
      </main>
    </>
  );
}

function Review({
  job,
  company,
  rules,
  showOriginal,
}: QueueItem & {
  rules: Rule[];
  showOriginal: boolean;
}) {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-5">
      <ReviewedJob
        job={job}
        company={company}
        canChangeLogo
        note={
          [
            company.status === "new" &&
              "Perusahaan baru, pastikan perusahaannya asli",
            company.status === "new" &&
              company.websiteUrl &&
              `Situsnya ${fullSiteOf(company.websiteUrl)}`,
            job.missingSince && "Mungkin sudah tutup, buka dulu halamannya",
          ]
            .filter(Boolean)
            .join(". ") || undefined
        }
      />
      <ul className="border-ink border-t-3 bg-panel pt-[3px]">
        {rules.map(({ code, name, text, status }) => (
          <li
            key={code}
            className="flex flex-wrap items-center gap-x-4 border-line border-b px-5 py-3 sm:flex-nowrap"
          >
            <span className="w-7 text-ink-muted text-small">{code}</span>
            <strong className="flex-1 sm:w-[190px] sm:flex-none">{name}</strong>
            <p className="order-last w-full min-w-0 wrap-anywhere sm:order-none sm:w-auto sm:flex-1">
              {text}
            </p>
            <strong className={status === "passed" ? "text-ok" : "text-danger"}>
              {statusText[status]}
            </strong>
          </li>
        ))}
      </ul>
      <ReviewForm
        key={job.id}
        job={job}
        needsFeeCheck={mentionsFee(job)}
        isNewCompany={company.status === "new"}
      >
        <ShownDescription job={job} showOriginal={showOriginal} />
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="font-bold">Tentang {company.name}</p>
            <p className="text-ink-muted text-small">
              {company.description
                ? "Sudah diisi, dan dipakai di semua lowongannya."
                : "Belum diisi. Boleh dikosongkan dulu."}
            </p>
          </div>
          <Link
            href={`/admin/perusahaan/${company.id}?lowongan=${job.id}`}
            className="py-3 font-bold text-small underline"
          >
            {company.description ? "Lihat dan ubah" : "Isi sekarang"}
          </Link>
        </div>
      </ReviewForm>
    </section>
  );
}

function ShownDescription({
  job,
  showOriginal,
}: {
  job: QueueItem["job"];
  showOriginal: boolean;
}) {
  const isTranslated = job.descriptionOriginal !== null;
  const text =
    showOriginal && isTranslated ? job.descriptionOriginal : job.description;
  const page = `/admin?lowongan=${job.id}`;
  const note = isTranslated
    ? "Versi Indonesianya diterjemahkan otomatis dari bahasa Inggris."
    : !job.description
      ? isOnLinkedIn(job.sourceUrl)
        ? "Isi LinkedIn tidak disalin. Mahasiswa melihat data di atas, lalu membaca penjelasan lengkapnya di LinkedIn."
        : "Belum diisi. Mahasiswa hanya melihat tautan ke sumbernya."
      : job.sourceLanguage === "en" &&
        "Tampil dalam bahasa Inggris, karena belum diterjemahkan.";

  return (
    <div className="flex flex-col items-start gap-3.5 wrap-anywhere rounded-card border border-line bg-panel p-5">
      <div className="flex w-full flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <p className="font-bold">Penjelasan yang akan tampil</p>
          {note && <p className="text-ink-muted text-small">{note}</p>}
        </div>
        {isTranslated && (
          <nav
            aria-label="Bahasa penjelasan"
            className="flex overflow-clip rounded-control border border-ink"
          >
            {[
              { label: "Bahasa Indonesia", href: page, isShown: !showOriginal },
              {
                label: "English (asli)",
                href: `${page}&teks=asli`,
                isShown: showOriginal,
              },
            ].map(({ label, href, isShown }) => (
              <Link
                key={label}
                href={href}
                scroll={false}
                aria-current={isShown || undefined}
                className="px-4 py-3 -outline-offset-4! aria-[current]:bg-ink aria-[current]:font-bold aria-[current]:text-panel aria-[current]:outline-panel!"
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {text && (
        <Description
          compact
          text={text}
          lang={isTranslated && !showOriginal ? "id" : job.sourceLanguage}
        />
      )}
      {isTranslated && (
        <Link
          href={`/admin/lowongan/${job.id}#description`}
          className="-my-2 py-2 font-bold text-small underline"
        >
          Perbaiki terjemahan
        </Link>
      )}
    </div>
  );
}
