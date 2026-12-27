import { IconBriefcase } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "./logo";

export function SiteMenu() {
  const t = useTranslations("Site");

  return (
    <header className="shrink-0 border-line border-b bg-panel px-4 py-2 lg:sticky lg:top-0 lg:h-dvh lg:w-62 lg:border-r lg:border-b-0 lg:pt-[22px]">
      <Link href="/" className="flex h-11 items-center rounded-control lg:px-3">
        <Logo />
      </Link>
      <nav aria-label={t("menu")} className="mt-[18px] hidden lg:block">
        <p className="mb-2 pl-3 text-ink-muted text-small">
          {t("internships")}
        </p>
        <Link
          href="/"
          aria-current="true"
          className="flex h-11 items-center gap-3 rounded-control bg-cream px-3 font-bold"
        >
          <IconBriefcase size={20} aria-hidden />
          {t("jobs")}
        </Link>
      </nav>
    </header>
  );
}
