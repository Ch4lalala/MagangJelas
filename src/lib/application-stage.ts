import type { applications } from "../db/schema.ts";

export const MAX_NOTE_LENGTH = 500;
export const NO_NEWS_DAYS = 14;

type Application = typeof applications.$inferSelect;
export type Status = Application["status"];
type InterviewStep = NonNullable<Application["interviewStep"]>;
export type Stage = Status | InterviewStep;

export const statusText: Record<Status, string> = {
  applied: "Sudah melamar",
  interview: "Interview",
  offer: "Offer",
  rejected: "Ditolak",
};

export const interviewStepText: Record<InterviewStep, string> = {
  online_test: "Tes online",
  interview_1: "Interview 1",
  interview_2: "Interview 2",
  interview_3: "Interview 3",
  interview_4: "Interview 4",
  interview_5: "Interview 5",
};

export const stageText: Record<Stage, string> = {
  ...statusText,
  ...interviewStepText,
};

export const stageOf = (
  application: Pick<Application, "status" | "interviewStep">,
): Stage => application.interviewStep ?? application.status;

const isInterviewStep = (stage: Stage): stage is InterviewStep =>
  stage in interviewStepText;

export const splitStage = (stage: Stage) =>
  isInterviewStep(stage)
    ? { status: "interview" as const, interviewStep: stage }
    : { status: stage, interviewStep: null };
