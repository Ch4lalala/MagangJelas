import { defineRouting } from "next-intl/routing";

export const localeCookie = {
  name: "NEXT_LOCALE",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
} as const;

export const routing = defineRouting({
  locales: ["id", "en"],
  defaultLocale: "id",
  localePrefix: "as-needed",
  // PRD: pengunjung baru selalu mendapat bahasa Indonesia, apa pun bahasa browsernya
  localeDetection: false,
  localeCookie,
});
