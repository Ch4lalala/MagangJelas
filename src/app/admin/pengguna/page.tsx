import { countSignups } from "@/db/admin";
import { requireAdmin } from "@/lib/auth";
import { dateText } from "@/lib/job-text";
import { AdminHeader } from "../admin-header";

const SHOWN_DAYS = 30;

const cell = "px-3 first:pl-4 last:pr-4 lg:first:pl-6 lg:last:pr-6";

export default async function UsersPage() {
  await requireAdmin();
  const days = await countSignups();
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const google = days.reduce((sum, day) => sum + day.google, 0);

  return (
    <>
      <AdminHeader current="/admin/pengguna" />
      <main className="flex flex-col gap-5 px-4 pt-8 pb-12 lg:px-10">
        <div>
          <h1 className="text-title">{total.toLocaleString("id")} pengguna</h1>
          <p className="mt-1 text-ink-muted">
            {google.toLocaleString("id")} daftar lewat Google,{" "}
            {(total - google).toLocaleString("id")} lewat email.
          </p>
        </div>
        {days.length > 0 && (
          <div className="max-w-[720px] border-ink border-t-3 bg-panel pt-[3px]">
            <table className="w-full text-left">
              <thead className="text-ink-muted text-small">
                <tr className="border-line border-b">
                  <th className={`${cell} py-3`}>Tanggal daftar</th>
                  <th className={`${cell} py-3 text-right`}>Google</th>
                  <th className={`${cell} py-3 text-right`}>Email</th>
                  <th className={`${cell} py-3 text-right`}>Total</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {days.slice(0, SHOWN_DAYS).map((day) => (
                  <tr key={day.day} className="border-line border-b">
                    <td className={`${cell} py-3`}>
                      {dateText(day.day, "numeric")}
                    </td>
                    <td className={`${cell} py-3 text-right`}>{day.google}</td>
                    <td className={`${cell} py-3 text-right`}>
                      {day.total - day.google}
                    </td>
                    <td className={`${cell} py-3 text-right font-bold`}>
                      {day.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-ink-muted text-small">
          Akunmu sendiri sebagai admin dan akun yang sudah dihapus tidak
          dihitung. Tabelnya memuat {SHOWN_DAYS} hari terakhir yang ada
          pendaftarnya.
        </p>
      </main>
    </>
  );
}
