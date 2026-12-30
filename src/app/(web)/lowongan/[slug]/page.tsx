import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getApplication } from "@/db/applications";
import { getPublishedJob } from "@/db/jobs";
import { getUser } from "@/lib/auth";
import { dateText, locationText, termsText } from "@/lib/job-text";
import { ApplicationProvider } from "./application";
import { ClosedJob } from "./closed-job";
import { JobArticle } from "./job-article";

const getJob = cache(getPublishedJob);

export async function generateMetadata({
  params,
}: PageProps<"/lowongan/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const job = await getJob(slug);
  if (!job) notFound();

  const { place, mode } = locationText(job);
  return {
    title: `${job.title} di ${job.companyName}`,
    description: [
      `Magang di ${job.companyName}`,
      `${place}, ${mode}`,
      termsText(job),
      ...(job.closesAt ? [`Tutup ${dateText(job.closesAt, "numeric")}`] : []),
    ].join(". "),
  };
}

export default async function JobPage({
  params,
  searchParams,
}: PageProps<"/lowongan/[slug]">) {
  const { slug } = await params;
  const job = await getJob(slug);
  if (!job) notFound();
  const user = await getUser();
  const application = user && (await getApplication(user.id, job.id));
  if (!job.isOpen && !application) return <ClosedJob job={job} />;

  const { teks } = await searchParams;
  return (
    <ApplicationProvider>
      <JobArticle
        job={job}
        showOriginal={teks === "asli"}
        isLoggedIn={Boolean(user)}
        appliedAt={application?.appliedAt}
      />
    </ApplicationProvider>
  );
}
