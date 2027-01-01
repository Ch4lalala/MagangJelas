import type { FilterGroup } from "./job-query";

const token = process.env.NEXT_PUBLIC_POSTHOG_TOKEN;

// Posisinya dipisah koma, misalnya "data,ai_ml"
export type TrackedJob = { lowongan: string; posisi: string };

type Details = {
  $pageview: undefined;
  "akun baru": undefined;
  "pencarian dipakai": undefined;
  "saringan dipakai": { saringan: FilterGroup };
  "lowongan dibuka": TrackedJob;
  "Lamar sekarang ditekan": TrackedJob & { lewat: string };
  "lowongan disimpan": TrackedJob;
  "ditandai melamar": undefined;
  "status lamaran diubah": undefined;
  "alert dibuat": undefined;
  "scan CV mulai": undefined;
  "scan CV selesai": undefined;
};

const sentDetails = ["saringan", "lowongan", "posisi", "lewat"];
// Dibutuhkan PostHog untuk menerima kiriman dan menghitung pengunjung tanpa cookie
const requiredProperties = [
  "token",
  "distinct_id",
  "$cookieless_mode",
  "$process_person_profile",
  "$raw_user_agent",
  "$host",
];

const plainPages =
  /^\/(tersimpan|lamaran|profil|pengaturan|privasi|aturan-lowongan)?$/;

// Hanya halaman di daftar ini yang dicatat, jadi admin dan halaman masuk tidak
// ikut. Alamat /matikan-alert memuat kunci alert, dan akhir alamat lowongan bisa
// diketik siapa saja
export function pageName(path: string) {
  if (plainPages.test(path)) return path;
  return ["/lowongan/[slug]", "/matikan-alert/[id]"].find((name) =>
    path.startsWith(name.slice(0, name.indexOf("["))),
  );
}

async function load(projectToken: string) {
  await new Promise<unknown>((resolve) => {
    if (document.readyState === "complete") resolve(null);
    else window.addEventListener("load", resolve, { once: true });
  });
  await new Promise<unknown>((resolve) =>
    (window.requestIdleCallback ?? window.setTimeout)(resolve),
  );
  const { posthog } = await import("posthog-js/dist/module.slim.no-external");
  posthog.init(projectToken, {
    api_host: "https://eu.i.posthog.com",
    cookieless_mode: "always",
    person_profiles: "never",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_conversations: true,
    disable_external_dependency_loading: true,
    // Sekaligus mematikan feature flag dan pengaturan dari PostHog
    advanced_disable_flags: true,
    // posthog-js menambahkan alamat lengkap, judul, dan asal pengunjung ke setiap
    // kiriman, jadi isinya disusun ulang dan hanya memuat yang ada di daftar
    before_send: (data) => {
      const page = data?.properties.page;
      if (!data || !page) return null;
      const { uuid, event, timestamp, properties } = data;
      const kept = [...requiredProperties, ...sentDetails].filter(
        (name) => name in properties,
      );
      return {
        uuid,
        event,
        timestamp,
        properties: {
          ...Object.fromEntries(kept.map((name) => [name, properties[name]])),
          $pathname: page,
          $current_url: location.origin + page,
        },
      };
    },
  });
  return posthog;
}

let page: string | undefined;
let client: ReturnType<typeof load> | undefined;

export function setTrackedPage(path: string | null) {
  page = path === null ? undefined : pageName(path);
}

export function track<Name extends keyof Details>(
  name: Name,
  ...[details]: Details[Name] extends undefined ? [] : [Details[Name]]
) {
  if (!token || !page) return;
  const properties = { ...details, page };
  client ??= load(token);
  // Web harus tetap jalan walaupun PostHog gagal dimuat atau diblokir
  client.then((posthog) => posthog.capture(name, properties)).catch(() => {});
}
