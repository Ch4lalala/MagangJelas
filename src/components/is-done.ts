import { unstable_rethrow } from "next/navigation";

export async function isDone(
  action: (previous: unknown, form: FormData) => Promise<string>,
  form: FormData,
) {
  try {
    return (await action(null, form)) === "done";
  } catch (error) {
    unstable_rethrow(error);
    return false;
  }
}
