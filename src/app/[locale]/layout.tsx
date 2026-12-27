import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/site-footer";
import { SiteMenu } from "@/components/site-menu";
import { routing } from "@/i18n/routing";
import "../../../design/tokens.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
});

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
      <body className="flex min-h-dvh flex-col bg-page text-body text-ink lg:flex-row">
        <NextIntlClientProvider messages={null}>
          <SiteMenu />
          <div className="flex min-w-0 flex-1 flex-col">
            {children}
            <SiteFooter />
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
