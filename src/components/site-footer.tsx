import { useLocale, useTranslations } from "next-intl";
import { LanguageLink } from "./language-link";

export function SiteFooter() {
  const t = useTranslations("Site");

  return (
    <footer className="flex flex-wrap justify-between gap-x-7 gap-y-4 border-line border-t px-4 pt-6 pb-9 text-ink-muted text-small lg:px-10">
      <p>{t("reportHint")}</p>
      <LanguageLink locale={useLocale() === "id" ? "en" : "id"}>
        {t("otherLanguage")}
      </LanguageLink>
    </footer>
  );
}
