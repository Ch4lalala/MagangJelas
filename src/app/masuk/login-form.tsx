"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { requestLink, resendLink } from "./actions";

type LoginState = Awaited<ReturnType<typeof resendLink>> | null;
type LoginAction = (state: LoginState, form: FormData) => Promise<LoginState>;

// Di server aksinya dipakai langsung, supaya formulirnya jalan tanpa JavaScript.
// Di browser, kiriman yang gagal karena internet putus ditangkap.
function catchOffline(action: LoginAction): LoginAction {
  if (typeof window === "undefined") return action;
  return async (state, form) => {
    try {
      return await action(state, form);
    } catch (error) {
      unstable_rethrow(error);
      return { status: "failed", email: String(form.get("email")) };
    }
  };
}

const requestAction = catchOffline(requestLink);
const resendAction = catchOffline(resendLink);

const statusText = {
  invalid: "Alamat emailnya belum benar. Contohnya nama@email.com.",
  failed: "Belum terkirim. Periksa internetmu atau coba lagi sebentar lagi.",
  sent: "Kalau emailnya terdaftar, tautan baru sudah dikirim.",
};

export function LoginForm() {
  const [state, formAction, isSending] = useActionState(requestAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-3.5">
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

const RESEND_WAIT_MS = 30_000;

export function ResendForm({ email }: { email: string }) {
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

export function NewLinkForm({ email }: { email: string }) {
  const [state, formAction, isSending] = useActionState(requestAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="email" value={email} />
      <p role="alert" className="font-bold text-danger empty:hidden">
        {state && !isSending && statusText[state.status]}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/masuk"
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
