"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import {
  type ReactNode,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { LoginDialog } from "@/components/login-dialog";
import { openDialog } from "@/components/open-dialog";
import { SidePanel } from "@/components/side-panel";
import { type JobQuery, jobListHref } from "@/lib/job-query";
import { type AlertStatus, sendAlertForm } from "./alert-actions";
import { groups, optionLabels } from "./filter-bar";

const PANEL_ID = "alert-panel";
const MAX_NAME_LENGTH = 100;

export function AlertButton({
  isLoggedIn,
  hasGoogle,
  listHref,
  className,
  children,
}: {
  isLoggedIn: boolean;
  hasGoogle: boolean;
  listHref: string;
  className: string;
  children: ReactNode;
}) {
  const loginDialog = useRef<HTMLDialogElement>(null);
  const [isLoginAsked, setIsLoginAsked] = useState(false);

  if (isLoggedIn) {
    return (
      <button
        type="button"
        {...openDialog(PANEL_ID)}
        className={`cursor-pointer ${className}`}
      >
        {children}
      </button>
    );
  }

  const query = `?${new URLSearchParams({
    kembali: `${listHref}${listHref.includes("?") ? "&" : "?"}alert=buat`,
  })}`;
  return (
    <>
      <Link
        href={`/masuk${query}`}
        prefetch={false}
        onClick={(event) => {
          event.preventDefault();
          setIsLoginAsked(true);
          loginDialog.current?.showModal();
        }}
        className={className}
      >
        {children}
      </Link>
      {isLoginAsked && (
        <LoginDialog
          ref={loginDialog}
          title="Masuk untuk membuat alert"
          text="Setelah masuk, kamu kembali ke formulir alert dengan saringan yang sama."
          query={query}
          hasGoogle={hasGoogle}
        />
      )}
    </>
  );
}

type FormState = Awaited<ReturnType<typeof sendAlertForm>> | null;

async function sendFromBrowser(previous: FormState, form: FormData) {
  try {
    return await sendAlertForm(previous, form);
  } catch (error) {
    unstable_rethrow(error);
    return { status: "failed", name: form.get("name") } as const;
  }
}

// Di server aksinya dipakai langsung, supaya formulirnya jalan tanpa JavaScript
const action = typeof window === "undefined" ? sendAlertForm : sendFromBrowser;

const errorText: Record<Exclude<AlertStatus, "created">, string> = {
  nameless: "Alertnya belum dibuat. Isi namanya dulu.",
  full: "Kamu sudah punya 5 alert. Hapus salah satu di Pengaturan, lalu coba lagi.",
  failed:
    "Alertnya belum dibuat. Periksa internetmu atau coba lagi sebentar lagi.",
};

const shownGroups = ["posisi", "mode", "kota", "lama"] as const;

export function AlertPanel({
  query,
  email,
  startsOpen,
}: {
  query: JobQuery;
  email: string;
  startsOpen: boolean;
}) {
  const [state, formAction, isSending] = useActionState<FormState, FormData>(
    action,
    null,
  );
  // Tanpa JavaScript, jawaban kirimannya datang bersama halaman yang baru
  const [isOpenAtFirst] = useState(startsOpen || state !== null);
  const isCreated = state?.status === "created";
  const listHref = jobListHref(query);

  useEffect(() => {
    if (!startsOpen) return;
    const panel = document.getElementById(PANEL_ID) as HTMLDialogElement;
    panel.close();
    panel.showModal();
    // Supaya panelnya tidak terbuka lagi saat halamannya dimuat ulang
    window.history.replaceState(null, "", listHref);
  }, [startsOpen, listHref]);

  const chosen = shownGroups.map((group) =>
    query[group].map((value) => optionLabels[group]?.[value] ?? value),
  );
  const defaultName =
    [query.cari, ...chosen.flat()].filter(Boolean).join(", ") ||
    "Semua lowongan";
  const rows = [
    ...(query.cari ? [["Pencarian", query.cari]] : []),
    ...shownGroups.map((group, index) => [
      groups[group].label,
      chosen[index].join(", ") || "Semua",
    ]),
    ["Aplikasi loker", query.loker.length > 0 ? "Tidak termasuk" : "Termasuk"],
  ];

  return (
    <SidePanel
      id={PANEL_ID}
      open={isOpenAtFirst}
      title={isCreated ? "Alert sudah dibuat" : "Buat alert"}
      text={
        isCreated
          ? `Kami kirim email ke ${email} saat ada lowongan baru yang cocok.`
          : "Satu email per hari, hanya kalau ada lowongan baru yang cocok."
      }
    >
      <p role="status" className="font-bold text-danger empty:hidden">
        {state &&
          !isSending &&
          state.status !== "created" &&
          errorText[state.status]}
      </p>
      {isCreated ? (
        <>
          <form method="dialog">
            <button
              type="submit"
              // biome-ignore lint/a11y/noAutofocus: tombol kirim yang tadi difokus sudah hilang
              autoFocus
              className="h-12 w-full cursor-pointer rounded-control bg-ink font-bold text-panel"
            >
              Tutup
            </button>
          </form>
          <Link
            href="/pengaturan"
            prefetch={false}
            className="-my-3 self-start py-3 font-bold underline"
          >
            Kelola alert
          </Link>
        </>
      ) : (
        <>
          <dl className="border-line border-t">
            {rows.map(([label, value]) => (
              <div key={label} className="flex border-line border-b py-[13px]">
                <dt className="w-30 shrink-0 text-ink-muted">{label}</dt>
                <dd className="min-w-0 flex-1 font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <form method="dialog">
            <button
              type="submit"
              className="-my-3 cursor-pointer py-3 font-bold underline"
            >
              Ubah saringan
            </button>
          </form>
          <form action={formAction} className="flex flex-col gap-6">
            <input
              type="hidden"
              name="filters"
              value={listHref.split("?")[1] ?? ""}
            />
            <label className="font-bold text-small">
              Nama alert
              <input
                name="name"
                required
                defaultValue={
                  state?.name?.toString() ??
                  defaultName.slice(0, MAX_NAME_LENGTH)
                }
                maxLength={MAX_NAME_LENGTH}
                autoComplete="off"
                className="mt-1.5 h-[50px] w-full rounded-control border-[1.5px] border-field px-3.5 font-normal text-body"
              />
            </label>
            <button
              type="submit"
              disabled={isSending}
              className="h-12 cursor-pointer rounded-control bg-ink font-bold text-panel disabled:cursor-default"
            >
              {isSending ? "Menyimpan…" : "Buat alert"}
            </button>
            <p className="text-ink-muted text-small">
              Dikirim ke {email}. Setiap email punya tautan untuk mematikan
              alert.
            </p>
          </form>
        </>
      )}
    </SidePanel>
  );
}
