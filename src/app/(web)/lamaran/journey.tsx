import { Fragment, type ReactNode } from "react";
import { CompanyLogo } from "@/components/company-logo";
import { Count } from "@/components/count";
import { NO_NEWS_DAYS, type Status, splitStage } from "@/lib/application-stage";
import type { BoardApplication } from "./application-card";

type JourneyApplication = Pick<
  BoardApplication,
  "id" | "companyName" | "companyLogoPath" | "stage" | "daysAgo"
> & { daysToReply: number | null };

type Branch = {
  label: string;
  bar: string;
  ribbon: string;
  applications: JourneyApplication[];
  isShort?: boolean;
  note?: string;
  // Interview: keterangannya di atas batang, dan di bawahnya ada ruang untuk cabang berikutnya
  spaceBelowLabel?: number;
};

const TOP = 36;
const GAP = 34;
const TOTAL_HEIGHT = 252;
const LINE_HEIGHT = 26;
const LOGOS_HEIGHT = 32;
const NOTE_HEIGHT = 28;
const MAX_LOGOS = 3;

const hasLogosBelow = ({ applications, isShort }: Branch) =>
  !isShort || applications.length > 1;

const labelHeight = (branch: Branch) =>
  LINE_HEIGHT +
  (hasLogosBelow(branch) ? LOGOS_HEIGHT : 0) +
  (branch.note ? NOTE_HEIGHT : 0);

// Batang yang tipis tetap diberi ruang setinggi keterangannya
function stack(branches: Branch[], unit: number) {
  let end = TOP - GAP;
  return branches
    .filter(({ applications }) => applications.length > 0)
    .map((branch) => {
      const { applications, spaceBelowLabel } = branch;
      const height = applications.length * unit;
      const space = Math.max(height, spaceBelowLabel ?? labelHeight(branch));
      const start = end + GAP;
      end = start + space;
      const top =
        spaceBelowLabel === undefined ? start + (space - height) / 2 : start;
      return { ...branch, height, top, end };
    });
}

type Placed = ReturnType<typeof stack>[number];

function Ribbons({
  from,
  to,
  height,
  className,
}: {
  from: number;
  to: Placed[];
  height: number;
  className: string;
}) {
  let start = from;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
      className={`absolute top-0 h-full w-[calc(var(--column)-8px)] ${className}`}
    >
      {to.map(({ label, ribbon, top, height: size }) => {
        const [left, right] = [start, top];
        start += size;
        return (
          <path
            key={label}
            d={`M0 ${left}C50 ${left} 50 ${right} 100 ${right}V${right + size}C50 ${right + size} 50 ${left + size} 0 ${left + size}Z`}
            className={ribbon}
          />
        );
      })}
    </svg>
  );
}

function Bar({
  top,
  height,
  className,
}: {
  top: number;
  height: number;
  className: string;
}) {
  return (
    <span
      style={{ top, height }}
      className={`absolute w-3 rounded-[4px] ${className}`}
    />
  );
}

function Line({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children?: ReactNode;
}) {
  return (
    <div className="flex h-[26px] items-center gap-1.5 whitespace-nowrap md:gap-2">
      <p>
        <span className="font-bold">{label}</span>{" "}
        <span className="text-ink-muted md:ml-1">
          <Count value={count} />
        </span>
      </p>
      {children}
    </div>
  );
}

function BranchLabel({
  branch,
  className,
}: {
  branch: Placed;
  className: string;
}) {
  const { label, applications, note, top, height } = branch;
  const hidden = applications.length - MAX_LOGOS;
  const logos = (
    <div className="flex items-center gap-1.5">
      {applications
        .slice(0, MAX_LOGOS)
        .map(({ id, companyName, companyLogoPath }) => (
          <CompanyLogo
            key={id}
            name={companyName}
            path={companyLogoPath}
            size={26}
          />
        ))}
      {hidden > 0 && (
        <span className="text-ink-muted text-small">+{hidden}</span>
      )}
    </div>
  );
  return (
    <div
      style={{ top: top + (height - labelHeight(branch)) / 2 }}
      className={`absolute flex flex-col gap-1.5 ${className}`}
    >
      <Line label={label} count={applications.length}>
        {!hasLogosBelow(branch) && logos}
      </Line>
      {hasLogosBelow(branch) && logos}
      {note && (
        <p className="mt-0.5 whitespace-nowrap text-ink-muted text-small">
          {note}
        </p>
      )}
    </div>
  );
}

function Diagram({ applications }: { applications: JourneyApplication[] }) {
  const unit = TOTAL_HEIGHT / applications.length;
  const inStatus = (...statuses: Status[]) =>
    applications.filter(({ stage }) =>
      statuses.includes(splitStage(stage).status),
    );
  const waiting = inStatus("applied");
  const late = waiting.filter(({ daysAgo }) => daysAgo >= NO_NEWS_DAYS).length;

  const results = stack(
    [
      {
        label: "Offer",
        bar: "bg-ok",
        ribbon: "fill-ok/25",
        applications: inStatus("offer"),
        isShort: true,
      },
      {
        label: "Masih berjalan",
        bar: "bg-stone-dark",
        ribbon: "fill-cream",
        applications: inStatus("interview"),
      },
    ],
    unit,
  );
  const answers = stack(
    [
      {
        label: "Interview",
        bar: "bg-stone-dark",
        ribbon: "fill-cream",
        applications: inStatus("interview", "offer"),
        spaceBelowLabel: (results.at(-1)?.end ?? 0) - TOP - GAP,
      },
      {
        label: "Ditolak",
        bar: "bg-danger",
        ribbon: "fill-danger/20",
        applications: inStatus("rejected"),
        isShort: true,
      },
      {
        label: "Belum ada kabar",
        bar: "bg-stone",
        ribbon: "fill-page",
        applications: waiting,
        note: late ? `${late} sudah 14 hari atau lebih` : undefined,
      },
    ],
    unit,
  );
  const answersEnd = answers[answers.length - 1].end;
  const height = Math.max(answersEnd, results.at(-1)?.end ?? 0) + 6;
  const top = TOP + (answersEnd - TOP - TOTAL_HEIGHT) / 2;

  return (
    <div
      style={{ height }}
      className="relative mt-[22px] text-small [--column:27%] md:text-body md:[--column:36%]"
    >
      <Ribbons from={top} to={answers} height={height} className="left-2.5" />
      <Ribbons
        from={TOP}
        to={results}
        height={height}
        className="left-[calc(var(--column)+10px)]"
      />
      <Bar top={top} height={TOTAL_HEIGHT} className="bg-ink" />
      <div style={{ top: top - 31 }} className="absolute">
        <Line label="Dilamar" count={applications.length} />
      </div>
      {answers.map((branch) => (
        <Fragment key={branch.label}>
          <Bar {...branch} className={`left-(--column) ${branch.bar}`} />
          {branch.spaceBelowLabel === undefined ? (
            <BranchLabel
              branch={branch}
              className="left-[calc(var(--column)+20px)] md:left-[calc(var(--column)+26px)]"
            />
          ) : (
            <>
              <div
                style={{ top: TOP - 31 }}
                className="absolute left-(--column)"
              >
                <Line label={branch.label} count={branch.applications.length} />
              </div>
              {results.map((result) => (
                <Fragment key={result.label}>
                  <Bar
                    {...result}
                    className={`left-[calc(var(--column)*2)] ${result.bar}`}
                  />
                  <BranchLabel
                    branch={result}
                    className="left-[calc(var(--column)*2+20px)] md:left-[calc(var(--column)*2+26px)]"
                  />
                </Fragment>
              ))}
            </>
          )}
        </Fragment>
      ))}
    </div>
  );
}

export function Journey({
  applications,
}: {
  applications: JourneyApplication[];
}) {
  const replies = applications.flatMap(({ daysToReply }) => daysToReply ?? []);
  const averageDays = Math.round(
    replies.reduce((total, days) => total + days, 0) / replies.length,
  );

  return (
    <section className="mt-6 rounded-card border border-line bg-panel px-5 pt-[26px] pb-7 lg:px-7">
      <h2 className="text-subtitle">
        Perjalanan{" "}
        {applications.length > 0 && <Count value={applications.length} />}{" "}
        lamaranmu
      </h2>
      <p className="mt-1 text-ink-muted">
        {applications.length === 0 &&
          "Diagramnya muncul setelah kamu menandai lamaran pertama."}
        {applications.length > 0 &&
          replies.length === 0 &&
          "Belum ada yang dibalas."}
        {replies.length > 0 && (
          <>
            <Count value={replies.length} /> sudah dibalas, rata-rata{" "}
            {averageDays ? (
              <>
                <Count value={averageDays} /> hari setelah melamar.
              </>
            ) : (
              "di hari yang sama."
            )}
          </>
        )}
      </p>
      {applications.length > 0 && <Diagram applications={applications} />}
    </section>
  );
}
