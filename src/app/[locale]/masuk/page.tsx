import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { LoginCard } from "./login-card";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const t = await getTranslations("Login");
  const { LoginForm: messages } = await getMessages();

  return (
    <LoginCard title={t("title")} text={t("adminOnly")}>
      <NextIntlClientProvider messages={{ LoginForm: messages }}>
        <LoginForm />
      </NextIntlClientProvider>
    </LoginCard>
  );
}
