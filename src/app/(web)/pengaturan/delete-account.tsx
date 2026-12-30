"use client";

import { IconTrash, IconX } from "@tabler/icons-react";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useState } from "react";
import { openDialog } from "@/components/open-dialog";
import { deleteAccount } from "./actions";

type FormState = Awaited<ReturnType<typeof deleteAccount>> | null;

async function deleteFromBrowser(previous: FormState, form: FormData) {
  try {
    return await deleteAccount(previous, form);
  } catch (error) {
    unstable_rethrow(error);
    return "failed";
  }
}

// Di server aksinya dipakai langsung, supaya formulirnya jalan tanpa JavaScript
const action =
  typeof window === "undefined" ? deleteAccount : deleteFromBrowser;

const DIALOG_ID = "delete-account";
const errorText = {
  unconfirmed: "Akunmu belum dihapus. Ketik “hapus” dulu.",
  failed:
    "Akunmu belum dihapus. Periksa internetmu atau coba lagi sebentar lagi.",
};

export function DeleteAccount({ contents }: { contents: string[] }) {
  const [state, formAction, isPending] = useActionState<FormState, FormData>(
    action,
    null,
  );
  // Tanpa JavaScript, jawaban kirimannya datang bersama halaman yang baru
  const [isOpenAtFirst] = useState(state !== null);

  return (
    <>
      <button
        type="button"
        {...openDialog(DIALOG_ID)}
        className="flex w-full cursor-pointer items-center gap-3.5 rounded-control py-4 text-left font-bold text-danger"
      >
        <IconTrash size={22} aria-hidden className="shrink-0" />
        Hapus akun dan semua data saya
      </button>
      <dialog
        id={DIALOG_ID}
        open={isOpenAtFirst}
        // Bisa sudah dibuka tombolnya sebelum JavaScript selesai dimuat
        suppressHydrationWarning
        closedby="any"
        aria-labelledby={`${DIALOG_ID}-title`}
        className="m-auto w-[calc(100%-2rem)] max-w-[520px] rounded-2xl bg-panel px-5 py-7 text-ink backdrop:bg-ink/40 sm:px-8"
      >
        <form id={`${DIALOG_ID}-close`} method="dialog" />
        <form action={formAction} className="flex flex-col gap-5">
          <div className="flex items-start gap-4">
            <h2 id={`${DIALOG_ID}-title`} className="min-w-0 flex-1 text-title">
              Hapus akun dan semua datamu?
            </h2>
            <button
              type="submit"
              form={`${DIALOG_ID}-close`}
              aria-label="Tutup"
              className="-mt-1.5 -mr-0.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control"
            >
              <IconX size={24} aria-hidden />
            </button>
          </div>
          <p>Yang ikut terhapus:</p>
          <ul className="list-disc pl-6">
            {contents.map((content) => (
              <li key={content}>{content}</li>
            ))}
          </ul>
          <p className="font-bold text-danger">
            Setelah dihapus, datanya tidak bisa dikembalikan.
          </p>
          <label className="font-bold text-small">
            Ketik “hapus” untuk melanjutkan
            <input
              name="confirmation"
              required
              autoComplete="off"
              autoCapitalize="none"
              className="mt-1.5 h-[50px] w-full rounded-control border-[1.5px] border-field px-3.5 font-normal text-body"
            />
          </label>
          <p role="alert" className="font-bold text-danger empty:hidden">
            {state && !isPending && errorText[state]}
          </p>
          <div className="flex gap-3">
            <button
              type="submit"
              form={`${DIALOG_ID}-close`}
              className="h-12 flex-1 cursor-pointer rounded-control border-[1.5px] border-ink font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="h-12 flex-1 cursor-pointer rounded-control bg-danger font-bold text-panel disabled:cursor-default"
            >
              {isPending ? "Menghapus…" : "Hapus akun"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
