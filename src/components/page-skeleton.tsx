import type { ReactNode } from "react";
import type { ListedJob } from "@/db/jobs";
import { JobCard } from "./job-card";

const now = new Date();
const job: ListedJob = {
  id: 0,
  slug: "",
  title: "Software Engineer Intern",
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

const Panel = ({
  className,
  children,
}: {
  className: string;
  children?: ReactNode;
}) => (
  <div
    className={`flex flex-col gap-4 rounded-card border border-line bg-panel px-5 py-7 lg:px-8 ${className}`}
  >
    <Bar className="h-7 w-48" />
    <Bar className="h-5 w-3/4" />
    {children}
  </div>
);

const Cards = ({ count }: { count: number }) => (
  <ul className="skeleton grid gap-x-6 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
    {Array.from({ length: count }, (_, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: kartunya kosong dan tidak pernah berpindah
      <li key={index} className="min-w-0">
        <JobCard job={job} now={now}>
          <div className="w-6 shrink-0" />
        </JobCard>
      </li>
    ))}
  </ul>
);

const Page = ({
  textStyle,
  children,
}: {
  textStyle: string;
  children: ReactNode;
}) => (
  <main
    aria-hidden
    className="flex-1 overflow-x-clip px-4 pt-6 pb-16 lg:px-10 lg:pt-10"
  >
    <Bar className="h-9 w-56 lg:h-12" />
    <Bar className={`max-w-sm ${textStyle}`} />
    {children}
  </main>
);

const accountPages: Record<string, ReactNode> = {
  "/tersimpan": (
    <Page textStyle="mt-2.5 mb-7 h-6">
      <Cards count={3} />
    </Page>
  ),
  "/lamaran": (
    <Page textStyle="mt-1.5 mb-6 h-12 min-[400px]:h-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {["applied", "interview", "offer", "rejected"].map((status) => (
          <div key={status} className="flex flex-col gap-2.5">
            <div className="h-[50px] rounded-[10px] border border-line bg-panel" />
            <Bar className="h-16 rounded-card md:h-60" />
          </div>
        ))}
      </div>
      <Panel className="mt-6 h-[301px] xl:h-[281px]" />
      <Panel className="mt-6 h-[424px]" />
    </Page>
  ),
  "/profil": (
    <Page textStyle="mt-1.5 mb-7 h-6">
      <Panel className="mb-6 h-[298px] min-[390px]:h-[266px] min-[412px]:h-[242px] sm:h-[210px]" />
      <Panel className="h-[766px] sm:h-[742px]" />
    </Page>
  ),
  "/pengaturan": (
    <Page textStyle="mt-1.5 mb-7 h-6">
      <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        <Panel className="h-[215px] min-[370px]:h-[191px]" />
        <Panel className="h-[236px] min-[380px]:h-[212px] sm:h-[188px] lg:h-[212px]" />
      </div>
    </Page>
  ),
};

export function skeletonOf(path: string, isLoggedIn: boolean) {
  if (path === "/") {
    return (
      <Page textStyle="mt-2.5 h-12 min-[402px]:h-6">
        <div className="mt-6 mb-5 flex h-[273px] flex-col gap-3 border-stone border-b md:h-[229px] lg:h-[241px] xl:h-[187px]">
          <Bar className="h-13 rounded-[10px]" />
          <Bar className="h-11 w-2/3 rounded-pill" />
          <Bar className="h-11 w-1/3 rounded-pill" />
        </div>
        <Cards count={12} />
      </Page>
    );
  }
  if (path.startsWith("/lowongan/")) {
    return (
      <main aria-hidden className="flex-1 px-4 pt-4 pb-16 lg:px-10">
        <Bar className="my-3 h-6 w-32" />
        <div className="mt-5 flex min-h-[600px] flex-col gap-8 rounded-card border border-line bg-panel px-5 pt-6 pb-8 lg:px-10 lg:pt-9">
          <div className="flex flex-col gap-x-6 gap-y-4 border-line border-b pb-8 sm:flex-row">
            <Bar className="size-[88px] shrink-0 rounded-[19px]" />
            <div className="flex-1">
              <Bar className="h-9 w-3/4" />
              <Bar className="mt-1 h-7 w-40" />
              <Bar className="mt-5 h-12 w-64" />
            </div>
          </div>
          <Bar className="h-40" />
          <Bar className="h-[82px] rounded-card" />
          <Bar className="h-40 w-2/3" />
        </div>
      </main>
    );
  }
  return isLoggedIn ? accountPages[path] : undefined;
}
