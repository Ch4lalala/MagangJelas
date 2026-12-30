"use client";

import { IconX } from "@tabler/icons-react";
import Link from "next/link";
import {
  type ComponentProps,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { LoginOptions } from "@/app/masuk/login-form";

function LoginDialog({
  ref,
  title,
  text,
  query,
  hasGoogle,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  text: string;
  query: string;
  hasGoogle: boolean;
}) {
  useEffect(() => ref.current?.showModal(), [ref]);

  return (
    <dialog
      ref={ref}
      closedby="any"
      aria-labelledby="login-title"
      className="m-auto w-[calc(100%-2rem)] max-w-[480px] flex-col gap-6 wrap-anywhere rounded-card border border-line bg-panel px-5 py-10 text-ink backdrop:bg-ink/40 open:flex sm:px-10"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-4">
          <h2 id="login-title" className="flex-1 text-title">
            {title}
          </h2>
          <form method="dialog">
            <button
              type="submit"
              aria-label="Tutup"
              className="-my-1.5 flex size-11 cursor-pointer items-center justify-center rounded-control"
            >
              <IconX size={24} aria-hidden />
            </button>
          </form>
        </div>
        <p className="text-ink-muted">{text}</p>
      </div>
      <LoginOptions query={query} hasGoogle={hasGoogle} />
    </dialog>
  );
}

export function LoginLink({
  title,
  text,
  query,
  hasGoogle,
  ...link
}: {
  title: string;
  text: string;
  query: string;
  hasGoogle: boolean;
} & Omit<ComponentProps<typeof Link>, "href">) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isAsked, setIsAsked] = useState(false);

  return (
    <>
      <Link
        {...link}
        href={`/masuk${query}`}
        prefetch={false}
        onClick={(event) => {
          event.preventDefault();
          setIsAsked(true);
          dialog.current?.showModal();
        }}
      />
      {isAsked && (
        <LoginDialog
          ref={dialog}
          title={title}
          text={text}
          query={query}
          hasGoogle={hasGoogle}
        />
      )}
    </>
  );
}
