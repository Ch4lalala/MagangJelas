import { IconLinkOff } from "@tabler/icons-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { Link } from "@/i18n/navigation";
import { readTypedEmail } from "../email-cookie";
import { NewLinkForm } from "../login-form";

export default async function ExpiredLinkPage() {
  const t = await getTranslations();
  const { LoginForm } = await getMessages();
  const email = await readTypedEmail();

  return (
    <div className="mb-6 w-full max-w-[640px] wrap-anywhere">
      <EmptyState
        titleAs="h1"
        icon={<IconLinkOff size={30} aria-hidden className="text-stone-dark" />}
        title={t("Login.expired")}
        text={
          email
            ? t("Login.expiredHint", { email })
            : t("Login.expiredHintNoEmail")
        }
      >
        {email ? (
          <NextIntlClientProvider messages={{ LoginForm }}>
            <NewLinkForm email={email} />
          </NextIntlClientProvider>
        ) : (
          <Link
            href="/masuk"
            className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
          >
            {t("LoginForm.sendNew")}
          </Link>
        )}
      </EmptyState>
    </div>
  );
}
