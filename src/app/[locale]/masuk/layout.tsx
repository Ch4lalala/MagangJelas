import { useLocale, useTranslations } from "next-intl";
import { LanguageLink } from "@/components/language-link";
import { Logo } from "@/components/logo";
import { Link } from "@/i18n/navigation";

export default function LoginLayout({
  children,
}: LayoutProps<"/[locale]/masuk">) {
  const t = useTranslations();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-20 items-center justify-between gap-4 px-4 lg:pr-10 lg:pl-7">
        <Logo />
        <Link
          href="/"
          className="-my-3 py-3 text-right font-bold text-small underline"
        >
          {t("Login.backToJobs")}
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 lg:px-10">
        {children}
      </main>
      <footer className="flex justify-end border-line border-t px-4 pt-6 pb-9 text-small lg:px-10">
        <LanguageLink locale={useLocale() === "id" ? "en" : "id"}>
          {t("Site.otherLanguage")}
        </LanguageLink>
      </footer>
    </div>
  );
}
