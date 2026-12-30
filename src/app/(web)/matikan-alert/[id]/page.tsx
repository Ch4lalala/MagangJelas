import { IconBellOff } from "@tabler/icons-react";
import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { getActiveAlertName, stopAlert } from "@/db/alerts";

export const metadata: Metadata = {
  title: "Matikan alert",
  robots: { index: false },
};

async function stop(form: FormData) {
  "use server";
  const { data: id } = z.uuid().safeParse(form.get("id"));
  if (id) await stopAlert(id);
  revalidatePath("/matikan-alert/[id]", "page");
}

export default async function StopAlertPage({
  params,
}: PageProps<"/matikan-alert/[id]">) {
  const { data: id } = z.uuid().safeParse((await params).id);
  const name = id && (await getActiveAlertName(id));

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <div className="wrap-anywhere">
        <EmptyState
          titleAs="h1"
          icon={
            <IconBellOff size={30} aria-hidden className="text-stone-dark" />
          }
          title={name ? "Matikan alert ini?" : "Alert ini sudah mati"}
          text={
            name
              ? `Kamu tidak akan menerima email lagi untuk “${name}”.`
              : "Tidak ada email lagi untuk alert ini. Kamu bisa menyalakannya lagi di Pengaturan."
          }
        >
          {name ? (
            // Pemindai email ikut membuka tautan, jadi baru mati setelah tombolnya ditekan
            <form action={stop}>
              <input type="hidden" name="id" value={id} />
              <button
                type="submit"
                className="h-12 cursor-pointer rounded-control bg-ink px-5 font-bold text-panel"
              >
                Matikan alert
              </button>
            </form>
          ) : (
            <Link
              href="/pengaturan"
              className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
            >
              Buka Pengaturan
            </Link>
          )}
        </EmptyState>
      </div>
    </main>
  );
}
