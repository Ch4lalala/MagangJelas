"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/app/admin/use-admin-form";
import {
  addFromCv,
  saveItem,
  saveLanguages,
  saveContact as saveOwnContact,
  saveUniqueItem,
  setItemsDeleted,
} from "@/db/profile";
import { roleGroup } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  asFields,
  id,
  isTicked,
  line,
  paragraph,
  points,
  requiredLine,
} from "@/lib/form-input";
import { parseWebAddress } from "@/lib/job-input";
import { logError } from "@/lib/log-error";
import { type DatedKind, datedSections } from "@/lib/profile";
import { skillName } from "@/worker/read-text";

async function change(save: (userId: string) => Promise<boolean>) {
  let isLoggedIn: boolean;
  try {
    const login = await getSession();
    isLoggedIn = login !== null;
    if (login && !(await save(login.user.id))) return false;
  } catch (error) {
    logError("Profil gagal diubah", error);
    return false;
  }
  if (!isLoggedIn) redirect("/masuk/perlu-masuk-lagi?kembali=/profil");
  revalidatePath("/profil");
  return true;
}

const notSaved = {
  message: "Belum tersimpan. Muat ulang halamannya, lalu coba lagi.",
};

async function saveForm<Values>(
  form: z.ZodSafeParseResult<Values>,
  save: (userId: string, values: Values) => Promise<boolean>,
): Promise<FormState> {
  if (!form.success) return asFields(form.error);
  const isSaved = await change((userId) => save(userId, form.data));
  return isSaved ? {} : notSaved;
}

const webAddress = (example: string) =>
  line(300).transform((text, context) => {
    const url = text && parseWebAddress(text);
    if (url !== null) return url;
    context.addIssue(`Alamatnya belum benar. Contohnya ${example}.`);
    return z.NEVER;
  });

const contactForm = z.object({
  name: line(100),
  email: line(254).pipe(
    z
      .email("Alamatnya belum benar. Contohnya nama@email.com.")
      .or(z.literal("")),
  ),
  city: line(60),
  phone: line(20).pipe(
    z
      .string()
      .regex(
        /^(\+?\d[\d ().-]{7,})?$/,
        "Nomornya belum benar. Contohnya 0812 3456 7890.",
      ),
  ),
  linkedin: webAddress("linkedin.com/in/namamu"),
  github: webAddress("github.com/namamu"),
  portfolio: webAddress("namamu.com"),
});

export async function saveContact(_previous: FormState, form: FormData) {
  return saveForm(
    contactForm.safeParse(Object.fromEntries(form)),
    saveOwnContact,
  );
}

const summaryForm = z.object({
  summary: paragraph(1000).pipe(z.string().min(1, "Isi ringkasannya.")),
});

export async function saveSummary(_previous: FormState, form: FormData) {
  return saveForm(
    summaryForm.safeParse(Object.fromEntries(form)),
    (userId, { summary }) => saveUniqueItem(userId, "summary", summary),
  );
}

const month = (message: string) =>
  z.string(message).regex(/^(19|20)\d\d-(0[1-9]|1[0-2])$/, message);

const notAsked = z.undefined().optional();

const period = {
  startMonth: month("Isi bulan mulai."),
  endMonth: month("Isi bulan selesai.").or(z.literal("")).default(""),
  isCurrent: isTicked,
};

function checkPeriod(
  { startMonth, endMonth, isCurrent }: z.output<z.ZodObject<typeof period>>,
  context: z.RefinementCtx,
) {
  const report = (message: string) =>
    context.addIssue({ code: "custom", path: ["endMonth"], message });
  if (isCurrent) return;
  if (!endMonth) {
    report("Isi bulan selesai, atau centang kalau masih berjalan.");
  } else if (endMonth < startMonth) {
    report("Bulan selesai tidak bisa lebih awal dari bulan mulai.");
  }
}

const asDates = ({
  startMonth,
  endMonth,
  isCurrent,
}: z.output<z.ZodObject<typeof period>>) => ({
  startMonth: `${startMonth}-01`,
  endMonth: isCurrent ? null : `${endMonth}-01`,
  isCurrent,
});

// Dijalankan juga saat isian lain salah, supaya semua kekurangan tampil sekaligus
const always = { when: () => true };

function datedForm(kind: DatedKind) {
  const { title, subtitle, hasLocation, hasGpa, hasUrl } = datedSections[kind];
  return z
    .object({
      id: id.optional(),
      title: requiredLine(150, title.missing),
      subtitle: subtitle ? requiredLine(150, subtitle.missing) : notAsked,
      location: hasLocation ? requiredLine(60, "Isi kotanya.") : notAsked,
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
    .superRefine(checkPeriod, always);
}

export async function saveDatedItem(
  kind: DatedKind,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  if (!Object.hasOwn(datedSections, kind)) return {};
  return saveForm(
    datedForm(kind).safeParse({
      ...Object.fromEntries(form),
      bullets: form.getAll("bullets"),
    }),
    (userId, { id, bullets, ...values }) =>
      saveItem(userId, id, {
        ...values,
        ...asDates(values),
        kind,
        bullets: bullets.filter(Boolean),
      }),
  );
}

const languageForm = z
  .object({
    languages: z
      .array(
        z.object({
          key: line(9),
          id: id.or(z.literal("").transform(() => undefined)),
          title: line(60),
          subtitle: line(60),
        }),
      )
      .max(20, "Paling banyak 20 bahasa."),
    deletedIds: z.array(id),
  })
  .superRefine(({ languages }, context) => {
    for (const { key, id, title, subtitle } of languages) {
      const report = (field: string, message: string) =>
        context.addIssue({
          code: "custom",
          path: [`${field}-${key}`],
          message,
        });
      if (!title && (id || subtitle)) report("title", "Isi bahasanya.");
      if (!subtitle && (id || title)) report("subtitle", "Isi kemampuannya.");
    }
  });

export async function saveLanguageList(_previous: FormState, form: FormData) {
  const [keys, ids, titles, subtitles] = ["key", "id", "title", "subtitle"].map(
    (name) => form.getAll(name),
  );
  return saveForm(
    languageForm.safeParse({
      languages: keys.map((key, index) => ({
        key,
        id: ids[index],
        title: titles[index],
        subtitle: subtitles[index],
      })),
      deletedIds: form.getAll("deletedId"),
    }),
    (userId, { languages, deletedIds }) =>
      saveLanguages(
        userId,
        languages
          .filter(({ title }) => title)
          .map(({ id, title, subtitle }) => ({ id, title, subtitle })),
        deletedIds,
      ),
  );
}

const newSkill = line(40).pipe(z.string().min(1)).transform(skillName);

const choiceForm = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("target_role"),
    title: z.enum(roleGroup.enumValues),
  }),
  z.object({
    kind: z.literal("skill"),
    title: newSkill,
  }),
]);

export async function addChoice(_previous: unknown, form: FormData) {
  const choice = choiceForm.safeParse(Object.fromEntries(form));
  if (!choice.success) return "failed";
  const { kind, title } = choice.data;
  const isSaved = await change((userId) => saveUniqueItem(userId, kind, title));
  return isSaved ? "done" : "failed";
}

const cvItem = (kind: "education" | "experience") => {
  const { title, subtitle } = datedSections[kind];
  return z
    .object({
      title: requiredLine(150, title.missing),
      subtitle: requiredLine(150, subtitle?.missing ?? ""),
      ...period,
    })
    .superRefine(checkPeriod, always)
    .transform((values) => ({ ...values, ...asDates(values), kind }));
};

const cvSkills = z.array(newSkill).max(100);
const cvKeys = z.array(line(9)).max(20);

export async function saveCv(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const skills = cvSkills.safeParse(form.getAll("skill"));
  const keys = cvKeys.safeParse(form.getAll("key"));
  if (!skills.success || !keys.success) {
    return {
      message: "Isinya terlalu banyak. Kurangi dulu, lalu simpan lagi.",
    };
  }
  const valuesOf = (key: string) =>
    Object.fromEntries(
      ["title", "subtitle", "startMonth", "endMonth", "isCurrent"].flatMap(
        (field) => {
          const value = form.get(`${field}-${key}`);
          return value === null ? [] : [[field, value]];
        },
      ),
    );
  const hasEducation = ["title", "subtitle"].some((field) =>
    String(form.get(`${field}-education`) ?? "").trim(),
  );
  const parsed = [
    ...(hasEducation ? [["education", "education"] as const] : []),
    ...keys.data.map((key) => ["experience", key] as const),
  ].map(([kind, key]) => ({
    key,
    result: cvItem(kind).safeParse(valuesOf(key)),
  }));
  const wrong = parsed.flatMap(({ key, result }) =>
    result.success
      ? []
      : Object.entries(asFields(result.error)?.fields ?? {}).map(
          ([field, message]) => [`${field}-${key}`, message],
        ),
  );
  if (wrong.length > 0) {
    return {
      message: "Ada isian yang perlu diperbaiki.",
      fields: Object.fromEntries(wrong),
    };
  }
  const items = parsed.flatMap(({ result }) => result.data ?? []);
  const isSaved = await change((userId) =>
    addFromCv(userId, skills.data, items),
  );
  return isSaved ? {} : notSaved;
}

const deletionForm = z.object({
  ids: z.array(id).min(1),
  change: z.enum(["delete", "restore"]),
});

export async function changeItems(_previous: unknown, form: FormData) {
  const items = deletionForm.safeParse({
    ids: form.getAll("id"),
    change: form.get("change"),
  });
  if (!items.success) return "failed";
  const isSaved = await change((userId) =>
    setItemsDeleted(userId, items.data.ids, items.data.change === "delete"),
  );
  return isSaved ? "done" : "failed";
}
