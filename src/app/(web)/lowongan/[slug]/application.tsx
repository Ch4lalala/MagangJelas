"use client";

import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useActionState,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isDone } from "@/components/is-done";
import { useSetMessage } from "@/components/messages";
import { type TrackedJob, track } from "@/lib/track";
import { apply } from "./actions";

const AskedContext = createContext<[boolean, (isAsked: boolean) => void]>([
  false,
  () => {},
]);

const JobContext = createContext<TrackedJob>({ lowongan: "", posisi: "" });

// Tombol lamar dan pertanyaan "Sudah melamar?" letaknya berjauhan
export function ApplicationProvider({
  slug,
  roles,
  children,
}: {
  slug: string;
  roles: string;
  children: ReactNode;
}) {
  const job = useMemo(() => ({ lowongan: slug, posisi: roles }), [slug, roles]);
  useEffect(() => track("lowongan dibuka", job), [job]);

  return (
    <JobContext value={job}>
      <AskedContext value={useState(false)}>{children}</AskedContext>
    </JobContext>
  );
}

export function ApplyLink({
  href,
  via,
  ...props
}: ComponentProps<"a"> & { via: string }) {
  const [, setIsAsked] = useContext(AskedContext);
  const job = useContext(JobContext);
  const open = () => {
    track("Lamar sekarang ditekan", { ...job, lewat: via });
    setIsAsked(true);
  };
  // Pertanyaannya sudah menunggu saat pengguna kembali. Aplikasi email tidak
  // memberi tahu browser kapan pengguna pergi dan kembali
  return <a {...props} href={href} onClick={open} />;
}

export function MarkApplied({
  slug,
  companyName,
}: {
  slug: string;
  companyName: string;
}) {
  const [isAsked, setIsAsked] = useContext(AskedContext);
  const setMessage = useSetMessage();
  const box = useRef<HTMLFormElement>(null);
  const markButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isAsked) box.current?.scrollIntoView({ block: "nearest" });
  }, [isAsked]);

  async function applyNow(form: FormData) {
    setMessage(slug);
    if (await isDone(apply, form)) {
      track("ditandai melamar");
      return;
    }
    setMessage(slug, {
      kind: "failed",
      text: "Lamaran gagal ditandai",
      onAction: () => applyNow(form),
    });
  }

  // Di server aksinya dipakai langsung, supaya tombolnya jalan tanpa JavaScript
  const [, formAction, isPending] = useActionState<unknown, FormData>(
    typeof window === "undefined" ? apply : (_, form) => applyNow(form),
    null,
  );

  return (
    <form
      ref={box}
      action={formAction}
      className={`flex scroll-mt-4 scroll-mb-20 flex-wrap items-center gap-3 rounded-card border py-4 pr-4 pl-5 ${isAsked ? "border-cream bg-cream" : "border-stone"}`}
    >
      <input type="hidden" name="lamar" value={slug} />
      <input type="hidden" name="kembali" value={`/lowongan/${slug}`} />
      <div role="status" className="min-w-0 flex-1 basis-60">
        <p className="font-bold">
          {isAsked ? `Sudah melamar di ${companyName}?` : "Status lamaran"}
        </p>
        {isAsked && (
          <p>
            Kalau sudah, lamarannya masuk ke Lamaran saya supaya bisa kamu
            pantau.
          </p>
        )}
      </div>
      {isAsked && (
        <button
          type="button"
          onClick={() => {
            setIsAsked(false);
            markButton.current?.focus();
          }}
          className="h-12 cursor-pointer rounded-control border-[1.5px] border-ink px-5 font-bold"
        >
          Belum
        </button>
      )}
      <button
        key="mark"
        ref={markButton}
        type="submit"
        disabled={isPending}
        className={`h-12 cursor-pointer rounded-control border-[1.5px] border-ink px-5 font-bold disabled:cursor-default ${isAsked ? "bg-ink text-panel" : ""}`}
      >
        {isAsked ? "Sudah" : "Tandai sudah melamar"}
      </button>
    </form>
  );
}
