import { notFound } from "next/navigation";
import { getPublishedJob } from "@/db/jobs";
import { ClosedJob } from "./closed-job";
import { OpenJob } from "./open-job";

export default async function JobPage({
  params,
  searchParams,
}: PageProps<"/lowongan/[slug]">) {
  const { slug } = await params;
  const job = await getPublishedJob(slug);
  if (!job) notFound();
  if (!job.isOpen) return <ClosedJob job={job} />;

  const { teks } = await searchParams;
  return <OpenJob job={job} showOriginal={teks === "asli"} />;
}
