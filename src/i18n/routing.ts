import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["id", "en"],
  defaultLocale: "id",
  localePrefix: "as-needed",
  // PRD: pengunjung baru selalu mendapat bahasa Indonesia, apa pun bahasa browsernya
  localeDetection: false,
  localeCookie: false,
});
