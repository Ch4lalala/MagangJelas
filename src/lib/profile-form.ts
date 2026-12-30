import { z } from "zod";
import { skillName } from "../worker/read-text.ts";
import {
  asFields,
  id,
  isTicked,
  line,
  paragraph,
  points,
  requiredLine,
} from "./form-input.ts";
import { parseWebAddress } from "./job-input.ts";
import { type DatedKind, datedSections } from "./profile.ts";

export const webAddress = (example: string) =>
  line(300).transform((text, context) => {
    const url = text && parseWebAddress(text);
    if (url !== null) return url;
    context.addIssue(`Alamatnya belum benar. Contohnya ${example}.`);
    return z.NEVER;
  });

export const summary = paragraph(1000).pipe(
  z.string().min(1, "Isi ringkasannya."),
);
export const newSkill = line(40).pipe(z.string().min(1)).transform(skillName);

const month = (message: string) =>
  z.string(message).regex(/^(19|20)\d\d-(0[1-9]|1[0-2])$/, message);
const period = {
  startMonth: month("Isi bulan mulai.").or(z.literal("")),
  endMonth: month("Isi bulan selesai.").or(z.literal("")).default(""),
  isCurrent: isTicked.or(z.boolean()),
};
const optionalLine = (max: number, message?: string) =>
  message ? requiredLine(max, message) : line(max);
const notAsked = z
  .unknown()
  .transform(() => undefined)
  .optional();

// Dijalankan juga saat isian lain salah, supaya semua kekurangan tampil sekaligus
const always = { when: () => true };

// Kota sering tidak tertulis di CV, jadi untuk isi dari CV boleh kosong
export function datedForm<Kind extends DatedKind>(
  kind: Kind,
  isFromCv?: boolean,
) {
  const { title, subtitle, hasLocation, hasGpa, hasUrl, isPeriodOptional } =
    datedSections[kind];
  return z
    .object({
      kind: z.literal(kind),
      id: id.optional(),
      section: kind === "custom" ? requiredLine(60, "") : notAsked,
      title: optionalLine(150, title.missing),
      subtitle: subtitle ? optionalLine(150, subtitle.missing) : notAsked,
      location: hasLocation
        ? optionalLine(60, isFromCv ? undefined : "Isi kotanya.")
        : notAsked,
      gpa: hasGpa
        ? line(4).pipe(
            z
              .string()
              .regex(
                /^([0-3]([.,]\d{1,2})?|4([.,]00?)?)?$/,
                "IPK dari 0 sampai 4. Contohnya 3,60.",
              )
              .transform((gpa) => gpa.replace(".", ",")),
          )
        : notAsked,
      url: hasUrl ? webAddress("github.com/namamu/proyekmu") : notAsked,
      ...period,
      bullets: points,
    })
    .superRefine(({ startMonth, endMonth, isCurrent }, context) => {
      const report = (path: string, message: string) =>
        context.addIssue({ code: "custom", path: [path], message });
      if (!startMonth && !(isPeriodOptional && !endMonth && !isCurrent)) {
        report("startMonth", "Isi bulan mulai.");
      }
      if (isCurrent) return;
      if (!endMonth) {
        if (isPeriodOptional) return;
        report(
          "endMonth",
          "Isi bulan selesai, atau centang kalau masih berjalan.",
        );
      } else if (endMonth < startMonth) {
        report(
          "endMonth",
          "Bulan selesai tidak bisa lebih awal dari bulan mulai.",
        );
      }
    }, always);
}

const cvItem = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("summary"), title: summary }),
  z.object({
    kind: z.literal("language"),
    title: requiredLine(60, "Isi bahasanya."),
    subtitle: requiredLine(60, "Isi kemampuannya."),
  }),
  datedForm("education", true),
  datedForm("experience", true),
  datedForm("project", true),
  datedForm("organization", true),
  datedForm("custom", true),
]);

// Dipakai di browser, sebelum isi dari CV disimpan
export function cvItemErrors(item: unknown) {
  const { success, error } = cvItem.safeParse(item);
  return success ? null : asFields(error);
}

export const cvForm = z.object({
  skills: z.array(newSkill).max(100),
  items: z.array(cvItem).max(200),
});
