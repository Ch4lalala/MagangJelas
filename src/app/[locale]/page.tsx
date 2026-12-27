import { useLocale, useTranslations } from "next-intl";
import { buttonStyle } from "@/components/button-style";
import { Logo } from "@/components/logo";
import { Link } from "@/i18n/navigation";

export default function HomePage() {
  const t = useTranslations("Home");
  const otherLocale = useLocale() === "id" ? "en" : "id";

  return (
    <main className="flex flex-col items-start gap-6 p-4 md:p-10">
      <Logo />
      <h1 className="text-[32px]/9 font-extrabold tracking-tight md:text-screen">
        {t("title")}
      </h1>
      <p className="max-w-prose text-ink-muted">{t("description")}</p>
      <Link
        href="/"
        locale={otherLocale}
        lang={otherLocale}
        className={buttonStyle("outline")}
      >
        {t("otherLanguage")}
      </Link>
    </main>
  );
}
