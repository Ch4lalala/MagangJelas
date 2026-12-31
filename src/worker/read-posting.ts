import type { foundVia } from "../db/schema.ts";
import {
  checkRules,
  isStale,
  isUnclearPay,
  mentionsFee,
  mentionsPay,
} from "../lib/job-rules.ts";
import { dateInWib } from "../lib/wib.ts";
import type { Posting } from "./read-page.ts";
import {
  cleanTitle,
  isOtherField,
  isWrittenSkill,
  noPay,
  readFields,
  roleGroupsIn,
} from "./read-text.ts";
import { readWithAi } from "./read-with-ai.ts";

export const NO_CONTENT = "isinya tidak terbaca";
const tasksOrRequirements =
  /tugas|tanggung jawab|syarat|kualifikasi|kriteria|responsibilit|requirement|qualification/i;

type Origin = {
  foundVia: (typeof foundVia.enumValues)[number];
  isLinkedInOnly?: boolean;
};

// Semua sumber dibaca dan diperiksa di sini. refused berisi alasan kenapa tidak masuk antrean.
export async function readPosting(
  posting: Posting,
  { foundVia, isLinkedInOnly = false }: Origin,
  now: Date,
) {
  const { title, text } = posting;
  if (posting.isAbroad) return { refused: "di luar Indonesia" };
  if (posting.facts.closesAt && posting.facts.closesAt < dateInWib(now)) {
    return { refused: "sudah tutup" };
  }
  if (isOtherField(title)) return { refused: "bukan IT" };

  const answer = await readWithAi(title, text, !isLinkedInOnly, now);
  if (answer) {
    if (!answer.isInternship) return { refused: "bukan lowongan magang" };
    if (!answer.isIt) return { refused: "bukan IT" };
    if (answer.isUnpaid) return { refused: "tidak dibayar" };
    if (answer.asksFee) return { refused: "memungut biaya" };
    if (answer.isAbroad) return { refused: "di luar Indonesia" };
    // Tanpa tugas dan syarat, yang terbaca biasanya hanya menu atau pemberitahuan cookie
    if (
      !isLinkedInOnly &&
      foundVia !== "careers_page" &&
      answer.fields.skills.length === 0 &&
      !tasksOrRequirements.test(text)
    ) {
      return { refused: NO_CONTENT };
    }
  }

  // Tanpa AI, hasil pencarian yang bidangnya tidak jelas kebanyakan artikel. Dicoba lagi nanti.
  if (
    !answer &&
    foundVia === "web_search" &&
    roleGroupsIn(title).length === 0
  ) {
    return { unclear: "bidangnya tidak jelas" };
  }

  const read = answer?.fields ?? readFields(title, text, now);
  const publishedOn = posting.publishedOn ?? answer?.postedOn ?? null;
  const job = {
    ...read,
    ...posting.facts,
    roleGroups:
      read.roleGroups.length > 0 ? read.roleGroups : roleGroupsIn(title),
    ...(isLinkedInOnly && {
      skills: read.skills.filter((skill) =>
        isWrittenSkill(skill, `${title}\n${text}`),
      ),
    }),
    evidence: { ...read.evidence, ...posting.evidence },
    // Kutipan LinkedIn tidak disimpan, jadi admin tidak bisa menilai sendiri angkanya
    ...(isLinkedInOnly &&
      !posting.evidence.pay &&
      isUnclearPay(read.evidence.pay, text) && {
        ...noPay,
        evidence: { ...read.evidence, pay: undefined },
      }),
    title,
    description: answer?.translation ?? (text || null),
    descriptionOriginal: answer?.translation ? text : null,
    sourceUrl: posting.url,
  };
  // Dicek dengan pencarian kata juga, bukan hanya oleh AI
  const checked = {
    ...job,
    postedAt: publishedOn ? new Date(publishedOn) : null,
    sourceName: "",
    applyVia: isLinkedInOnly ? ("job_board" as const) : ("company" as const),
  };
  const broken = checkRules(checked, now).find(
    ({ status }) => status === "broken",
  );
  if (broken) {
    return {
      refused: broken.code === "A4" ? "tidak dibayar" : "sudah tutup",
    };
  }
  if (isStale(checked, now)) {
    return { refused: "tayang lebih dari 90 hari tanpa tanggal tutup" };
  }

  return {
    job: {
      ...job,
      title: cleanTitle(title, job.city),
      publishedOn,
      evidence: {
        ...job.evidence,
        ...(isLinkedInOnly && mentionsFee(checked) && { mentionsFee: true }),
        ...(isLinkedInOnly && mentionsPay(checked) && { mentionsPay: true }),
        ...(answer?.asksFee === null && { isFeeUnclear: true }),
      },
    },
    companyName: answer?.companyName ?? null,
    usageIds: answer?.usageIds ?? [],
  };
}
