import type { ListedJob } from "@/db/jobs";
import { getSavedJobIds } from "@/db/saved-jobs";
import { getUser, isGoogleReady } from "@/lib/auth";
import { SaveButton } from "./save-button";

export async function SaveJob({
  job,
  isOutlined = false,
}: {
  job: Pick<ListedJob, "id" | "slug" | "title" | "roleGroups">;
  isOutlined?: boolean;
}) {
  const user = await getUser();
  const isSaved = user ? (await getSavedJobIds(user.id)).has(job.id) : false;

  return (
    <SaveButton
      slug={job.slug}
      title={job.title}
      roles={job.roleGroups.join()}
      isLoggedIn={Boolean(user)}
      isSaved={isSaved}
      hasGoogle={isGoogleReady}
      isOutlined={isOutlined}
    />
  );
}
