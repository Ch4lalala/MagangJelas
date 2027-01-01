"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { type ReactNode, useActionState, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { LoginLink } from "@/components/login-dialog";
import { openDialog } from "@/components/open-dialog";
import { SidePanel } from "@/components/side-panel";
import { type JobQuery, jobListHref } from "@/lib/job-query";
import { track } from "@/lib/track";
import {
  type AlertFormState,
  type ReplacedAlert,
  sendAlertForm,
} from "./alert-actions";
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
    <LoginLink
      title="Masuk untuk membuat alert"
      text="Setelah masuk, kamu kembali ke formulir alert dengan saringan yang sama."
      query={query}
      hasGoogle={hasGoogle}
      className={className}
    >
      {children}
    </LoginLink>
  );
}

async function sendFromBrowser(
  previous: AlertFormState,
  form: FormData,
): Promise<AlertFormState> {
  try {
    const answer = await sendAlertForm(previous, form);
    if (answer?.status === "created" || answer?.status === "replaced") {
      track("alert dibuat");
    }
    return answer;
  } catch (error) {
    unstable_rethrow(error);
    return { ...previous, status: "failed", name: form.get("name") };
  }
}

// Di server aksinya dipakai langsung, supaya formulirnya jalan tanpa JavaScript
const action = typeof window === "undefined" ? sendAlertForm : sendFromBrowser;

const doneTitle = {
  created: "Alert sudah dibuat",
  replaced: "Alert sudah diganti",
};

const errorText = {
  nameless: "Alertnya belum dibuat. Isi namanya dulu.",
  limited:
    "Terlalu banyak alert dibuat dari jaringanmu. Coba lagi satu jam lagi.",
  failed:
    "Alertnya belum dibuat. Periksa internetmu atau coba lagi sebentar lagi.",
};

const shownGroups = ["posisi", "mode", "kota", "lama"] as const;

export function AlertPanel({
  query,
  email,
  replacedAlert,
  startsOpen,
}: {
  query: JobQuery;
  email: string;
  replacedAlert: ReplacedAlert;
  startsOpen: boolean;
}) {
  const [state, formAction, isSending] = useActionState<
    AlertFormState,
    FormData
  >(action, null);
  // Tanpa JavaScript, jawaban kirimannya datang bersama halaman yang baru
  const [isOpenAtFirst] = useState(startsOpen || state !== null);
  const status = state?.status;
  const isDone = status === "created" || status === "replaced";
  const replaced = state?.replaced ?? replacedAlert;
  const listHref = jobListHref(query);

  useEffect(() => {
    if (!startsOpen && !status) return;
    const panel = document.getElementById(PANEL_ID) as HTMLDialogElement;
    // Panel dan dialognya bergantian, dan yang baru muncul belum terbuka
    if (!panel.matches(":modal")) {
      panel.close();
      panel.showModal();
    }
    if (!startsOpen) return;
    // Supaya panelnya tidak terbuka lagi saat halamannya dimuat ulang
    window.history.replaceState(null, "", listHref);
  }, [startsOpen, status, listHref]);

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
    ["LinkedIn", query.loker.length > 0 ? "Tidak termasuk" : "Termasuk"],
  ];

  const name = state?.name?.toString() ?? defaultName.slice(0, MAX_NAME_LENGTH);
  const filters = (
    <input type="hidden" name="filters" value={listHref.split("?")[1] ?? ""} />
  );
  const error = (
    <p role="status" className="font-bold text-danger empty:hidden">
      {!isSending && status && status in errorText
        ? errorText[status as keyof typeof errorText]
        : null}
    </p>
  );

  if (replaced && !isDone) {
    return (
      <ConfirmDialog
        id={PANEL_ID}
        open={isOpenAtFirst}
        title="Ganti alert lamamu?"
        action={formAction}
        submitText={isSending ? "Mengganti…" : "Ganti alert"}
        isPending={isSending}
      >
        {error}
        <p>
          Satu akun bisa punya satu alert. Yang lama akan diganti dengan
          saringan yang sedang kamu pakai.
        </p>
        <div className="rounded-[10px] bg-page p-4">
          <p className="text-ink-muted text-small">Alert sekarang</p>
          <p className="mt-0.5 font-bold">{replaced.name}</p>
        </div>
        {filters}
        <input type="hidden" name="name" value={name} />
        <input type="hidden" name="replacedId" value={replaced.id} />
      </ConfirmDialog>
    );
  }

  return (
    <SidePanel
      id={PANEL_ID}
      open={isOpenAtFirst}
      title={isDone ? doneTitle[status] : "Buat alert"}
      text={
        isDone
          ? `Kami kirim email ke ${email} saat ada lowongan baru yang cocok.`
          : "Satu email per hari, hanya kalau ada lowongan baru yang cocok."
      }
    >
      {error}
      {isDone ? (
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
              // Alert juga dibuat untuk pilihan yang belum punya lowongan
              onClick={() =>
                document
                  .getElementById("saringan")
                  ?.setAttribute("data-semua", "")
              }
              className="-my-3 cursor-pointer py-3 font-bold underline"
            >
              Ubah saringan
            </button>
          </form>
          <form action={formAction} className="flex flex-col gap-6">
            {filters}
            <label className="font-bold text-small">
              Nama alert
              <input
                name="name"
                required
                defaultValue={name}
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
