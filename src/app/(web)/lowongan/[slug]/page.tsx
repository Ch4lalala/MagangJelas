import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPublishedJob } from "@/db/jobs";
import { dateText, locationText, termsText } from "@/lib/job-text";
import { ClosedJob } from "./closed-job";
import { OpenJob } from "./open-job";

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
  if (!job.isOpen) return <ClosedJob job={job} />;

  const { teks } = await searchParams;
  return <OpenJob job={job} showOriginal={teks === "asli"} />;
}
