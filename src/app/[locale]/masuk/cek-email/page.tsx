import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { readTypedEmail } from "../email-cookie";
import { LoginCard } from "../login-card";
import { ResendForm } from "../login-form";

export default async function CheckEmailPage() {
  const email = await readTypedEmail();
  if (!email) return redirect({ href: "/masuk", locale: await getLocale() });

  const t = await getTranslations();
  const { LoginForm: messages } = await getMessages();

  return (
    <LoginCard
      title={t("Login.checkEmail")}
      text={t("Login.linkSent", { email })}
    >
      <p>{t("Login.notReceived")}</p>
      <div className="flex flex-col gap-2">
        <NextIntlClientProvider messages={{ LoginForm: messages }}>
          <ResendForm email={email} />
        </NextIntlClientProvider>
        <Link
          href="/masuk"
          className="flex h-12 items-center justify-center rounded-control border-[1.5px] border-ink font-bold"
        >
          {t("LoginForm.changeEmail")}
        </Link>
      </div>
    </LoginCard>
  );
}
