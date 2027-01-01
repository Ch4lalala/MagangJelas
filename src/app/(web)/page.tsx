import {
  IconAdjustmentsHorizontal,
  IconBell,
  IconRefresh,
  IconSearch,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Count } from "@/components/count";
import { EmptyState } from "@/components/empty-state";
import { JobCard } from "@/components/job-card";
import { SaveJob } from "@/components/save-job";
import { getReplacedAlert } from "@/db/alerts";
import { listOpenJobs } from "@/db/jobs";
import { listOwnedSkills } from "@/db/profile";
import { getUser, isGoogleReady } from "@/lib/auth";
import {
  alertQuery,
  isFiltered,
  jobListHref,
  parseJobQuery,
  resetAll,
  shownSort,
  sortsFor,
} from "@/lib/job-query";
import { logError } from "@/lib/log-error";
import { AlertButton, AlertPanel } from "./create-alert";
import { FilterBar } from "./filter-bar";
import { JobPages } from "./job-pages";
import { Pagination } from "./pagination";
import { SkillInvite } from "./skill-invite";

export const metadata: Metadata = { title: "Lowongan magang IT yang dibayar" };

export default async function JobsPage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const query = parseJobQuery(params);
  const user = await getUser();
  const [ownedSkills, replacedAlert] = user
    ? await Promise.all([
        listOwnedSkills(user.id).catch((error) => {
          logError("Keahlian di profil gagal dibaca", error);
          return [];
        }),
        getReplacedAlert(user.id).catch((error) =>
          logError("Alert yang sekarang gagal dibaca", error),
        ),
      ])
    : [];
  const sortOptions = sortsFor(Boolean(ownedSkills));
  const list = await listOpenJobs(
    query,
    shownSort(query, sortOptions),
    ownedSkills ?? [],
  ).catch((error) => {
    logError("Daftar lowongan gagal dimuat", error);
    return null;
  });
  const filtered = isFiltered(query);
  const now = new Date();
  const alertButton = {
    isLoggedIn: Boolean(user),
    hasGoogle: isGoogleReady,
    listHref: jobListHref(query),
  };

  return (
    <main className="flex-1 overflow-x-clip px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        Lowongan magang IT
      </h1>
      <p className="mt-2.5 text-ink-muted">
        Semuanya dibayar dan sudah dicek sebelum tampil.
      </p>
      <FilterBar
        query={query}
        sortOptions={sortOptions}
        options={list?.options}
        alertLinks={
          <>
            <AlertButton
              {...alertButton}
              className="flex h-11 items-center gap-2 rounded-control"
            >
              <IconBell size={20} aria-hidden className="text-ink-muted" />
              Buat alert
            </AlertButton>
            <Link
              href="/pengaturan"
              prefetch={false}
              className="flex h-11 items-center gap-2 rounded-control"
            >
              <IconAdjustmentsHorizontal
                size={20}
                aria-hidden
                className="text-ink-muted"
              />
              Kelola alert
            </Link>
          </>
        }
      >
        {list && (
          <p
            role="status"
            className="min-w-0 flex-1 break-words text-[32px]/9 font-extrabold tracking-tight lg:text-right lg:text-screen"
          >
            <Count value={list.total} />{" "}
            <span className="ml-1 text-ink-muted text-subtitle">
              hasil{query.cari && ` untuk “${query.cari}”`}
            </span>
          </p>
        )}
      </FilterBar>
      <div className="mt-5" role={list ? undefined : "alert"}>
        {!list ? (
          <EmptyState
            icon={
              <IconRefresh size={30} aria-hidden className="text-stone-dark" />
            }
            title="Lowongan gagal dimuat"
            text="Saringanmu masih tersimpan. Coba muat ulang."
          >
            <a
              href={jobListHref(query)}
              className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
            >
              Muat ulang
            </a>
          </EmptyState>
        ) : list.total === 0 ? (
          <EmptyState
            icon={<IconSearch size={30} aria-hidden />}
            title={
              filtered
                ? "Belum ada lowongan yang pas"
                : "Belum ada lowongan yang buka"
            }
            text={
              filtered
                ? "Coba hapus sebagian saringan, atau buat alert supaya kamu dikabari saat ada yang baru."
                : "Coba lagi besok."
            }
          >
            {filtered && (
              <div className="flex flex-wrap justify-center gap-3">
                <AlertButton
                  {...alertButton}
                  className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
                >
                  Buat alert
                </AlertButton>
                <Link
                  href={jobListHref(resetAll(query))}
                  className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
                >
                  Reset semua
                </Link>
              </div>
            )}
          </EmptyState>
        ) : (
          <>
            {user && !ownedSkills && <SkillInvite />}
            <JobPages
              key={jobListHref({ ...query, halaman: 1 })}
              page={list.page}
            >
              {list.items.map((job) => (
                <li key={job.id} className="min-w-0">
                  <JobCard job={job} now={now} ownedSkills={ownedSkills}>
                    <SaveJob job={job} />
                  </JobCard>
                </li>
              ))}
            </JobPages>
          </>
        )}
      </div>
      {list && list.pageCount > 1 && (
        <Pagination query={query} page={list.page} pageCount={list.pageCount}>
          Menampilkan {list.offset + 1}–{list.offset + list.items.length} dari{" "}
          {list.total.toLocaleString("id")}
        </Pagination>
      )}
      {user ? (
        <AlertPanel
          key={jobListHref(alertQuery(query))}
          query={alertQuery(query)}
          email={user.email}
          replacedAlert={replacedAlert ?? undefined}
          startsOpen={params.alert === "buat"}
        />
      ) : null}
    </main>
  );
}
