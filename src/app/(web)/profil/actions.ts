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
import { asFields, id, line } from "@/lib/form-input";
import { logError } from "@/lib/log-error";
import { type DatedKind, datedSections } from "@/lib/profile";
import {
  cvForm,
  datedForm,
  newSkill,
  summary,
  webAddress,
} from "@/lib/profile-form";
import type { CvItem } from "@/lib/read-cv";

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

const summaryForm = z.object({ title: summary });

export async function saveSummary(_previous: FormState, form: FormData) {
  return saveForm(
    summaryForm.safeParse(Object.fromEntries(form)),
    (userId, { title }) => saveUniqueItem(userId, "summary", title),
  );
}

const asDate = (month: string) => (month ? `${month}-01` : null);

const asSaved = <Values extends z.output<ReturnType<typeof datedForm>>>({
  startMonth,
  endMonth,
  isCurrent,
  bullets,
  ...values
}: Values) => ({
  ...values,
  startMonth: asDate(startMonth),
  endMonth: isCurrent ? null : asDate(endMonth),
  isCurrent,
  bullets: bullets.filter(Boolean),
});

export async function saveDatedItem(
  kind: DatedKind,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  if (!Object.hasOwn(datedSections, kind)) return {};
  return saveForm(
    datedForm(kind).safeParse({
      ...Object.fromEntries(form),
      kind,
      bullets: form.getAll("bullets"),
    }),
    (userId, { id, ...values }) => saveItem(userId, id, asSaved(values)),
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

export async function saveCv(cv: {
  skills: string[];
  items: CvItem[];
}): Promise<FormState> {
  const form = cvForm.safeParse(cv);
  if (!form.success) {
    return {
      message: "Isinya terlalu banyak. Kurangi dulu, lalu simpan lagi.",
    };
  }
  const { skills, items } = form.data;
  const isSaved = await change((userId) =>
    addFromCv(
      userId,
      skills,
      items.map((item) => ("bullets" in item ? asSaved(item) : item)),
    ),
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
