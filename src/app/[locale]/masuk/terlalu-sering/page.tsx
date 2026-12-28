import { IconHourglass } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/empty-state";
import { Link } from "@/i18n/navigation";

export default function TooManyAttemptsPage() {
  const t = useTranslations("Login");

  return (
    <div className="mb-6 w-full max-w-[640px]">
      <EmptyState
        titleAs="h1"
        icon={
          <IconHourglass size={30} aria-hidden className="text-stone-dark" />
        }
        title={t("tooMany")}
        text={t("tooManyHint")}
      >
        <Link
          href="/"
          className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
        >
          {t("seeJobs")}
        </Link>
        <p className="text-ink-muted text-small">{t("code", { code: 429 })}</p>
      </EmptyState>
    </div>
  );
}
