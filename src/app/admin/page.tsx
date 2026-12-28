import { eq } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import icon from "../../../design/logo/ikon-di-latar-gelap.svg";

export default async function QueuePage() {
  await requireAdmin();
  const t = await getTranslations("Admin");
  const waiting = await db.$count(jobs, eq(jobs.status, "pending"));

  return (
    <>
      <header className="flex h-16 items-center gap-7 bg-ink px-10 text-panel">
        <span className="flex items-center gap-[9px] text-subtitle">
          <Image src={icon} alt="" width={28} height={28} />
          {t("name")}
        </span>
        <nav aria-label={t("menu")}>
          <Link
            href="/admin"
            aria-current="page"
            className="font-bold underline"
          >
            {t("queue")}
          </Link>
        </nav>
      </header>
      <main className="px-10 py-8">
        <h1 className="text-title">{t("waiting", { count: waiting })}</h1>
      </main>
    </>
  );
}
