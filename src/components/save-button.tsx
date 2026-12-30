"use client";

import { IconBookmark, IconBookmarkFilled } from "@tabler/icons-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { isDone } from "./is-done";
import { LoginDialog } from "./login-dialog";
import { useSetMessage } from "./messages";
import { save, unsave } from "./save-actions";

export function SaveButton({
  slug,
  title,
  isLoggedIn,
  isSaved,
  hasGoogle,
  isOutlined,
}: {
  slug: string;
  title: string;
  isLoggedIn: boolean;
  isSaved: boolean;
  hasGoogle: boolean;
  isOutlined: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams().toString();
  const setMessage = useSetMessage();
  const saveButton = useRef<HTMLButtonElement>(null);
  const loginDialog = useRef<HTMLDialogElement>(null);
  const [isLoginAsked, setIsLoginAsked] = useState(false);

  const currentPath = searchParams ? `${pathname}?${searchParams}` : pathname;
  const buttonStyle = `flex cursor-pointer items-center justify-center rounded-control ${isOutlined ? "size-12 border-[1.5px] border-ink" : "-m-2.5 size-11"}`;

  async function saveNow(form: FormData) {
    setMessage(slug);
    if (await isDone(save, form)) return;
    setMessage(slug, {
      kind: "failed",
      text: "Lowongan gagal disimpan",
      onAction: () => saveNow(form),
    });
  }

  async function unsaveNow(form: FormData) {
    // Kartunya hilang dari Tersimpan, jadi fokus keyboard butuh tempat baru
    const takesFocus =
      pathname === "/tersimpan" &&
      saveButton.current?.matches(":focus-visible");
    setMessage(slug);
    const isDeleted = await isDone(unsave, form);
    setMessage(
      slug,
      isDeleted
        ? {
            kind: "undo",
            text: `${title} dihapus dari Tersimpan`,
            onAction: () => saveNow(form),
            takesFocus,
          }
        : {
            kind: "failed",
            text: "Lowongan gagal dihapus",
            onAction: () => unsaveNow(form),
          },
    );
  }

  const serverAction = isSaved ? unsave : save;
  const clientAction = isSaved ? unsaveNow : saveNow;
  // Di server aksinya dipakai langsung, supaya tombolnya jalan tanpa JavaScript
  const [, formAction] = useActionState<unknown, FormData>(
    typeof window === "undefined"
      ? serverAction
      : (_, form) => clientAction(form),
    null,
  );

  if (!isLoggedIn) {
    const query = `?${new URLSearchParams({ simpan: slug, kembali: currentPath })}`;
    return (
      <div className="relative shrink-0">
        <Link
          href={`/masuk${query}`}
          prefetch={false}
          aria-label={`Simpan ${title}`}
          onClick={(event) => {
            event.preventDefault();
            setIsLoginAsked(true);
            loginDialog.current?.showModal();
          }}
          className={buttonStyle}
        >
          <IconBookmark size={24} aria-hidden className="text-stone-dark" />
        </Link>
        {isLoginAsked && (
          <LoginDialog
            ref={loginDialog}
            title="Masuk untuk menyimpan"
            text={`Setelah masuk, ${title} langsung tersimpan dan bisa dibuka dari perangkat mana pun.`}
            query={query}
            hasGoogle={hasGoogle}
          />
        )}
      </div>
    );
  }

  return (
    <form action={formAction} className="relative shrink-0">
      <input type="hidden" name="simpan" value={slug} />
      <input type="hidden" name="kembali" value={currentPath} />
      <button
        ref={saveButton}
        type="submit"
        aria-label={
          isSaved ? `Hapus ${title} dari Tersimpan` : `Simpan ${title}`
        }
        className={buttonStyle}
      >
        {isSaved ? (
          <IconBookmarkFilled size={24} aria-hidden />
        ) : (
          <IconBookmark size={24} aria-hidden className="text-stone-dark" />
        )}
      </button>
    </form>
  );
}
