"use client";

import { unstable_rethrow } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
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

export function LoginForm() {
  const t = useTranslations("LoginForm");
  const [state, formAction, isSending] = useActionState(requestAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-3.5">
      <label className="font-bold text-small">
        {t("email")}
        <input
          type="email"
          name="email"
          required
          defaultValue={state?.email}
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          className="mt-1.5 h-[50px] w-full rounded-control border-[1.5px] border-field px-3.5 font-normal text-body placeholder:text-ink-muted placeholder:opacity-100"
        />
      </label>
      <p role="alert" className="font-bold text-danger empty:hidden">
        {state && !isSending && t(`status.${state.status}`)}
      </p>
      <button
        type="submit"
        disabled={isSending}
        className="h-12 cursor-pointer rounded-control bg-ink font-bold text-panel disabled:cursor-default"
      >
        {t(isSending ? "sending" : "continue")}
      </button>
    </form>
  );
}

const RESEND_WAIT_MS = 30_000;

export function ResendForm({ email }: { email: string }) {
  const t = useTranslations("LoginForm");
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
        {state && !isSending && t(`status.${state.status}`)}
      </p>
      <button
        type="submit"
        disabled={isSending || isWaiting}
        className="h-12 cursor-pointer rounded-control border-[1.5px] border-ink font-bold disabled:cursor-default disabled:border-line disabled:text-ink-muted"
      >
        {t(isSending ? "sending" : "resend")}
      </button>
    </form>
  );
}

export function NewLinkForm({ email }: { email: string }) {
  const t = useTranslations("LoginForm");
  const [state, formAction, isSending] = useActionState(requestAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="email" value={email} />
      <p role="alert" className="font-bold text-danger empty:hidden">
        {state && !isSending && t(`status.${state.status}`)}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/masuk"
          className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
        >
          {t("changeEmail")}
        </Link>
        <button
          type="submit"
          disabled={isSending}
          className="h-12 cursor-pointer rounded-control bg-ink px-5 font-bold text-panel disabled:cursor-default"
        >
          {t(isSending ? "sending" : "sendNew")}
        </button>
      </div>
    </form>
  );
}
