"use client";

import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import googleLogo from "../../../design/logo/google.png";
import {
  changeName,
  requestLink,
  resendLink,
  saveName,
  startGoogleLogin,
} from "./actions";

type LoginState = { status: keyof typeof statusText; email: string } | null;
type LoginAction = (state: LoginState, form: FormData) => Promise<LoginState>;

// Di server aksinya dipakai langsung, supaya formulirnya jalan tanpa JavaScript.
// Di browser, kiriman yang gagal karena internet putus ditangkap.
function catchOffline(
  action: LoginAction,
  status: keyof typeof statusText = "failed",
): LoginAction {
  if (typeof window === "undefined") return action;
  return async (state, form) => {
    try {
      return await action(state, form);
    } catch (error) {
      unstable_rethrow(error);
      return { status, email: String(form.get("email")) };
    }
  };
}

const requestAction = catchOffline(requestLink);
const resendAction = catchOffline(resendLink);
const googleAction = catchOffline(startGoogleLogin, "googleFailed");
const nameAction = catchOffline(saveName, "nameFailed");
const changeNameAction = catchOffline(changeName, "nameFailed");

const statusText = {
  invalid: "Alamat emailnya belum benar. Contohnya nama@email.com.",
  failed: "Belum terkirim. Periksa internetmu atau coba lagi sebentar lagi.",
  sent: "Tautan baru sudah dikirim.",
  googleFailed: "Belum bisa masuk dengan Google. Coba lagi, atau pakai email.",
  nameless: "Tulis namamu dulu, paling panjang 100 huruf.",
  nameFailed: "Namamu belum tersimpan. Coba lagi.",
  nameSaved: "Namamu sudah tersimpan.",
};

function LoginForm({ query }: { query: string }) {
  const [state, formAction, isSending] = useActionState(requestAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-3.5">
      <input type="hidden" name="query" value={query} />
      <label className="font-bold text-small">
        Email
        <input
          type="email"
          name="email"
          required
          defaultValue={state?.email}
          placeholder="nama@email.com"
          autoComplete="email"
          className="mt-1.5 h-[50px] w-full rounded-control border-[1.5px] border-field px-3.5 font-normal text-body placeholder:text-ink-muted placeholder:opacity-100"
        />
      </label>
      <p role="alert" className="font-bold text-danger empty:hidden">
        {state && !isSending && statusText[state.status]}
      </p>
      <button
        type="submit"
        disabled={isSending}
        className="h-12 cursor-pointer rounded-control bg-ink font-bold text-panel disabled:cursor-default"
      >
        {isSending ? "Mengirim…" : "Lanjut dengan email"}
      </button>
    </form>
  );
}

function GoogleForm({
  query,
  hasFailed,
}: {
  query: string;
  hasFailed: boolean;
}) {
  const [state, formAction, isOpening] = useActionState<LoginState, FormData>(
    googleAction,
    hasFailed ? { status: "googleFailed", email: "" } : null,
  );

  return (
    <form action={formAction} className="flex flex-col gap-3.5">
      <input type="hidden" name="query" value={query} />
      <button
        type="submit"
        disabled={isOpening}
        className="flex h-12 cursor-pointer items-center justify-center gap-2.5 rounded-control border-[1.5px] border-ink font-bold disabled:cursor-default"
      >
        <Image src={googleLogo} alt="" width={20} height={20} />
        Lanjut dengan Google
      </button>
      <p role="alert" className="font-bold text-danger empty:hidden">
        {state && !isOpening && statusText[state.status]}
      </p>
    </form>
  );
}

export function LoginOptions({
  query,
  hasGoogle,
  googleFailed = false,
}: {
  query: string;
  hasGoogle: boolean;
  googleFailed?: boolean;
}) {
  return (
    <>
      {hasGoogle && (
        <>
          <GoogleForm query={query} hasFailed={googleFailed} />
          <p className="flex items-center gap-3 text-ink-muted text-small before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
            atau pakai email
          </p>
        </>
      )}
      <LoginForm query={query} />
      <p className="text-ink-muted text-small">
        Dengan melanjutkan, kamu setuju dengan{" "}
        <Link href="/privasi" className="underline">
          kebijakan privasi
        </Link>{" "}
        kami.
      </p>
    </>
  );
}

export function NameForm({ query }: { query: string }) {
  const [state, formAction, isSaving] = useActionState(nameAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="query" value={query} />
      <label className="font-bold text-small">
        Nama lengkap
        <input
          name="name"
          required
          maxLength={100}
          placeholder="Contoh: Budi Santoso"
          autoComplete="name"
          className="mt-1.5 h-[50px] w-full rounded-control border-[1.5px] border-field px-3.5 font-normal text-body placeholder:text-ink-muted placeholder:opacity-100"
        />
      </label>
      <p role="alert" className="font-bold text-danger empty:hidden">
        {state && !isSaving && statusText[state.status]}
      </p>
      <button
        type="submit"
        disabled={isSaving}
        className="h-12 cursor-pointer rounded-control bg-ink font-bold text-panel disabled:cursor-default"
      >
        {isSaving ? "Menyimpan…" : "Mulai cari magang"}
      </button>
    </form>
  );
}

export function ChangeNameForm({ name }: { name: string }) {
  const [state, formAction, isSaving] = useActionState(changeNameAction, null);

  return (
    <form action={formAction} className="border-line border-b pt-4 pb-5">
      <input type="hidden" name="query" value="?kembali=/pengaturan" />
      <label htmlFor="name" className="font-bold text-small">
        Nama lengkap
      </label>
      <div className="mt-1.5 flex gap-3">
        <input
          id="name"
          name="name"
          required
          maxLength={100}
          defaultValue={name}
          placeholder="Contoh: Budi Santoso"
          autoComplete="name"
          className="h-12 w-full min-w-0 rounded-control border-[1.5px] border-field px-3.5 placeholder:text-ink-muted placeholder:opacity-100"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="h-12 shrink-0 cursor-pointer rounded-control border-[1.5px] border-ink px-5 font-bold disabled:cursor-default"
        >
          {isSaving ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
      <p
        role="status"
        className={`mt-2 font-bold empty:hidden ${state?.status === "nameSaved" ? "" : "text-danger"}`}
      >
        {state && !isSaving && statusText[state.status]}
      </p>
    </form>
  );
}

const RESEND_WAIT_MS = 30_000;

export function ResendForm({ email, query }: { email: string; query: string }) {
  const [state, formAction, isSending] = useActionState(resendAction, null);
  const [isWaiting, setIsWaiting] = useState(false);

  useEffect(() => {
    if (state && state.status !== "sent") return;
    setIsWaiting(true);
    const timer = setTimeout(() => setIsWaiting(false), RESEND_WAIT_MS);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="query" value={query} />
      <p
        role="status"
        className={`font-bold empty:hidden ${state?.status === "sent" ? "" : "text-danger"}`}
      >
        {state && !isSending && statusText[state.status]}
      </p>
      <button
        type="submit"
        disabled={isSending || isWaiting}
        className="h-12 cursor-pointer rounded-control border-[1.5px] border-ink font-bold disabled:cursor-default disabled:border-line disabled:text-ink-muted"
      >
        {isSending ? "Mengirim…" : "Kirim ulang"}
      </button>
    </form>
  );
}

export function NewLinkForm({
  email,
  query,
}: {
  email: string;
  query: string;
}) {
  const [state, formAction, isSending] = useActionState(requestAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="query" value={query} />
      <p role="alert" className="font-bold text-danger empty:hidden">
        {state && !isSending && statusText[state.status]}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href={`/masuk${query}`}
          className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
        >
          Ganti email
        </Link>
        <button
          type="submit"
          disabled={isSending}
          className="h-12 cursor-pointer rounded-control bg-ink px-5 font-bold text-panel disabled:cursor-default"
        >
          {isSending ? "Mengirim…" : "Kirim tautan baru"}
        </button>
      </div>
    </form>
  );
}
