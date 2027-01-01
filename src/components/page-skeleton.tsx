import type { ReactNode } from "react";
import type { ListedJob } from "@/db/jobs";
import { JobCard } from "./job-card";

const now = new Date();
const job: ListedJob = {
  id: 0,
  slug: "",
  title: "Software Engineer Intern",
  roleGroups: [],
  companyName: "Perusahaan",
  companyLogoPath: null,
  city: "Jakarta Selatan",
  workMode: "hybrid",
  durationMinMonths: 6,
  durationMaxMonths: 6,
  payMin: null,
  payMax: null,
  payCurrency: null,
  payPeriod: null,
  skills: ["JavaScript", "Git"],
  postedAt: now,
  closesAt: null,
};

const Bar = ({ className }: { className: string }) => (
  <div className={`animate-pulse rounded-[6px] bg-cream ${className}`} />
);

const Panel = ({ className }: { className: string }) => (
  <div
    className={`flex flex-col gap-4 rounded-card border border-line bg-panel px-5 py-7 lg:px-8 ${className}`}
  >
    <Bar className="h-7 w-48" />
    <Bar className="h-5 w-3/4" />
  </div>
);

const Cards = () => (
  <ul className="skeleton grid gap-x-6 md:grid-cols-2 xl:grid-cols-3">
    {["", "max-md:hidden", "max-xl:hidden"].map((className) => (
      <li key={className} className={`min-w-0 ${className}`}>
        <JobCard job={job} now={now}>
          <div className="w-6 shrink-0" />
        </JobCard>
      </li>
    ))}
  </ul>
);

const Page = ({ text, children }: { text: ReactNode; children: ReactNode }) => (
  <main className="px-4 pt-6 lg:px-10 lg:pt-10">
    <Bar className="h-9 w-56 lg:h-12" />
    {text}
    {children}
  </main>
);

export type NextPage = { path: string; linkText?: string | null };

function skeletonOf(
  { path, linkText }: NextPage,
  account: string | undefined,
  invite: ReactNode,
) {
  if (path === "/") {
    return (
      <Page text={<Bar className="mt-2.5 h-12 max-w-sm min-[402px]:h-6" />}>
        <div className="mt-6 mb-5 flex h-[273px] flex-col gap-3 border-stone border-b md:h-[229px] lg:h-[241px] xl:h-[187px]">
          <Bar className="h-13 rounded-[10px]" />
          <Bar className="h-11 w-2/3 rounded-pill" />
          <Bar className="h-11 w-1/3 rounded-pill" />
        </div>
        <div className="animate-pulse [&>section>*]:invisible">{invite}</div>
        <Cards />
      </Page>
    );
  }
  if (path.startsWith("/lowongan/")) {
    return (
      <main className="flex flex-1 flex-col px-4 pt-4 lg:px-10">
        <Bar className="my-3 h-6 w-32" />
        <div className="mt-2 flex flex-1 flex-col gap-x-6 gap-y-4 rounded-t-card border border-line bg-panel px-5 pt-6 sm:flex-row lg:px-10 lg:pt-9">
          <Bar className="size-[88px] shrink-0 rounded-[19px]" />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <p className="w-fit animate-pulse rounded-[6px] bg-cream text-[32px]/9 font-extrabold tracking-tight text-transparent">
              {linkText || job.title}
            </p>
            <Bar className="mt-1 h-7 w-40" />
          </div>
        </div>
      </main>
    );
  }
  if (!account) return;
  if (path === "/tersimpan") {
    return (
      <Page text={<Bar className="mt-2.5 mb-7 h-6 max-w-sm" />}>
        <Cards />
      </Page>
    );
  }
  if (path === "/lamaran") {
    return (
      <Page
        text={<Bar className="mt-1.5 mb-6 h-12 max-w-sm min-[400px]:h-6" />}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 max-md:*:nth-2:hidden max-xl:*:nth-[n+3]:hidden">
          {["applied", "interview", "offer", "rejected"].map((status) => (
            <div key={status} className="flex flex-col gap-2.5">
              <div className="h-[50px] rounded-[10px] border border-line bg-panel" />
              <Bar className="h-16 rounded-card md:h-60" />
            </div>
          ))}
        </div>
      </Page>
    );
  }
  if (path === "/profil") {
    return (
      <Page
        text={
          <p className="mt-1.5 mb-7 w-fit animate-pulse rounded-[6px] bg-cream text-transparent wrap-anywhere">
            {account}
          </p>
        }
      >
        <Panel className="h-[266px] sm:h-[210px]" />
      </Page>
    );
  }
  if (path === "/pengaturan") {
    return (
      <Page text={<Bar className="mt-1.5 mb-7 h-6 max-w-sm" />}>
        <div className="grid items-start gap-x-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          <Panel className="h-[306px]" />
          <Panel className="h-[212px] max-lg:hidden" />
        </div>
      </Page>
    );
  }
}

// Menutupi halaman lama, bukan menggantikannya, supaya posisi gulirnya tetap
// tercatat untuk tombol kembali. Yang digambar hanya bagian yang letaknya
// sudah pasti, supaya tidak ada yang bergeser saat isinya datang
export function pageSkeleton(
  next: NextPage,
  account: string | undefined,
  invite: ReactNode,
) {
  const skeleton = skeletonOf(next, account, invite);

  return (
    skeleton && (
      <div className="fixed inset-0 z-9 overflow-hidden bg-page lg:left-62">
        <div inert className="flex h-full flex-col">
          <div className="h-[61px] shrink-0 border-line border-b bg-panel lg:hidden" />
          {skeleton}
        </div>
      </div>
    )
  );
}
