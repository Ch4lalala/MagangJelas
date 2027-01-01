"use client";

import { IconTrash } from "@tabler/icons-react";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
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
      <ConfirmDialog
        id={DIALOG_ID}
        open={isOpenAtFirst}
        title="Hapus akun dan semua datamu?"
        action={formAction}
        submitText={isPending ? "Menghapus…" : "Hapus akun"}
        isPending={isPending}
        isDanger
      >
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
      </ConfirmDialog>
    </>
  );
}
