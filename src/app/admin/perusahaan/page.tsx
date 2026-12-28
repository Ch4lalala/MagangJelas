import Link from "next/link";
import { CompanyLogo } from "@/components/company-logo";
import { listWatchedCompanies } from "@/db/admin";
import type { companies } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { dateInWib, daysBetween } from "@/lib/wib";
import { AdminHeader } from "../admin-header";
import { buttonStyle } from "../fields";

type Company = typeof companies.$inferSelect;

const LATE_AFTER_DAYS = 7;

const boardText: Partial<Record<Company["fetchMethod"], string>> = {
  greenhouse: "Papan Greenhouse",
  lever: "Papan Lever",
  ashby: "Papan Ashby",
};

const manualText = {
  forbidden: "Manual, situs melarang bot",
  unreadable: "Manual, tidak terbaca",
};

function methodText({ fetchMethod, manualReason }: Company) {
  if (fetchMethod === "careers_page") return "Otomatis, baca halaman";
  if (fetchMethod !== "manual") return "Otomatis lewat API";
  return manualReason ? manualText[manualReason] : "Manual";
}

function daysText(days: number) {
  if (days === 0) return "Hari ini";
  return days === 1 ? "Kemarin" : `${days} hari lalu`;
}

const cell = "px-3 first:pl-4 last:pr-4 lg:first:pl-6 lg:last:pr-6";

export default async function CompaniesPage() {
  await requireAdmin();
  const items = await listWatchedCompanies();
  const today = dateInWib(new Date());

  return (
    <>
      <AdminHeader current="/admin/perusahaan" />
      <main className="flex flex-col gap-5 px-4 pt-8 pb-12 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-title">
            {items.length.toLocaleString("id")} perusahaan dipantau
          </h1>
          <Link href="/admin/perusahaan/tambah" className={buttonStyle.main}>
            Tambah perusahaan
          </Link>
        </div>
        {items.length > 0 && (
          <div className="relative overflow-x-auto border-ink border-t-3 bg-panel pt-[3px]">
            <table className="w-full min-w-[1080px] table-fixed text-left">
              <thead className="text-ink-muted text-small">
                <tr className="border-line border-b">
                  <th className={`${cell} w-[270px] py-3`}>Perusahaan</th>
                  <th className={`${cell} py-3`}>Halaman karier</th>
                  <th className={`${cell} w-[240px] py-3`}>Cara pengambilan</th>
                  <th className={`${cell} w-[160px] py-3`}>Terakhir dicek</th>
                  <th className={`${cell} w-[160px] py-3`}>Lowongan IT</th>
                </tr>
              </thead>
              <tbody>
                {items.map(({ company, openJobs, pendingJobs }) => {
                  const days = company.lastCheckedAt
                    ? daysBetween(dateInWib(company.lastCheckedAt), today)
                    : null;
                  return (
                    <tr
                      key={company.id}
                      className="wrap-anywhere border-line border-b"
                    >
                      <td className={`${cell} py-4`}>
                        <Link
                          href={`/admin/perusahaan/${company.id}`}
                          className="flex items-center gap-3 font-bold hover:underline"
                        >
                          <CompanyLogo
                            name={company.name}
                            path={company.logoPath}
                            size={39}
                          />
                          {company.name}
                        </Link>
                      </td>
                      <td className={`${cell} py-4`}>
                        {boardText[company.fetchMethod] ??
                          (company.careersUrl ? (
                            <a
                              href={company.careersUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              {company.careersUrl.replace(
                                /^https?:\/\/(www\.)?|\/$/g,
                                "",
                              )}
                              <span className="sr-only">
                                (terbuka di tab baru)
                              </span>
                            </a>
                          ) : (
                            "Belum diisi"
                          ))}
                      </td>
                      <td className={`${cell} py-4`}>{methodText(company)}</td>
                      <td
                        className={`${cell} py-4 ${days === null || days > LATE_AFTER_DAYS ? "text-danger" : ""}`}
                      >
                        {days === null ? "Belum pernah" : daysText(days)}
                      </td>
                      <td className={`${cell} py-4`}>
                        {[
                          openJobs > 0 && `${openJobs} tampil`,
                          pendingJobs > 0 && `${pendingJobs} menunggu`,
                        ]
                          .filter(Boolean)
                          .join(", ") || "Tidak ada"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-ink-muted text-small">
          Perusahaan baru masuk ke sini otomatis setelah lowongan pertamanya
          kamu setujui. Yang otomatis dicek setiap hari. Merah berarti sudah
          lebih dari 7 hari tidak dicek.
        </p>
      </main>
    </>
  );
}
