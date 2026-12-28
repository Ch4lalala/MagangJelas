import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { plusJakartaSans } from "../font";
import "../../../design/tokens.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Site");
  return { title: "MagangJelas", description: t("description") };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    <html lang={locale} className={plusJakartaSans.className}>
      <body className="bg-page text-body text-ink">
        <NextIntlClientProvider messages={null}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
