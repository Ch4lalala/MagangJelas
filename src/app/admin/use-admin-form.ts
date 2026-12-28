import { unstable_rethrow } from "next/navigation";
import { type SubmitEvent, startTransition, useActionState } from "react";

export type FormState = {
  message?: string;
  fields?: Record<string, string>;
} | null;

export function useAdminForm(
  action: (previous: FormState, form: FormData) => Promise<FormState>,
) {
  const [state, run, isPending] = useActionState<FormState, FormData>(
    async (previous, form) => {
      try {
        return await action(previous, form);
      } catch (error) {
        unstable_rethrow(error);
        return {
          message:
            "Belum tersimpan. Periksa internetmu atau coba lagi sebentar lagi.",
        };
      }
    },
    null,
  );

  return {
    state,
    isPending,
    formProps: {
      // Dipakai kalau tombolnya diklik sebelum JavaScript selesai dimuat
      action: run,
      // Selain itu dikirim sendiri, karena React mengosongkan formulir yang dikirim
      // lewat action, termasuk saat isinya ditolak
      onSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(
          event.currentTarget,
          event.nativeEvent.submitter,
        );
        startTransition(() => run(form));
      },
    },
  };
}
