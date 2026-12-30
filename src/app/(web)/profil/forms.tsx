"use client";

import { IconPlus, IconTrash } from "@tabler/icons-react";
import { type ComponentProps, useRef, useState } from "react";
import { Checkbox, TextArea, TextField } from "@/app/admin/fields";
import { PointsInput } from "@/app/admin/points-input";
import type { ProfileItem } from "@/db/profile";
import {
  type Contact,
  type DatedKind,
  datedSections,
  joinNames,
} from "@/lib/profile";
import {
  saveContact,
  saveDatedItem,
  saveLanguageList,
  saveSummary,
} from "./actions";
import { useDeletionMessage } from "./delete-button";
import { EditForm } from "./edit-panel";
import { MonthField } from "./month-field";

const row = "flex items-start gap-3";
const addressText = (url?: string | null) =>
  url?.replace(/^https:\/\//, "").replace(/\/$/, "");

export function ContactForm({ contact }: { contact: Contact }) {
  return (
    <EditForm action={saveContact} canCancel>
      {(errors) => (
        <>
          <TextField
            label="Nama lengkap"
            name="name"
            autoComplete="name"
            maxLength={100}
            defaultValue={contact.name}
            error={errors.name}
          />
          <TextField
            label="Email untuk CV"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            defaultValue={contact.email}
            error={errors.email}
          />
          <div className={row}>
            <TextField
              label="Kota"
              name="city"
              maxLength={60}
              placeholder="Contoh: Bandung"
              defaultValue={contact.city}
              error={errors.city}
            />
            <TextField
              label="Nomor HP"
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="Contoh: 0812…"
              defaultValue={contact.phone}
              error={errors.phone}
            />
          </div>
          <TextField
            label="LinkedIn"
            name="linkedin"
            inputMode="url"
            maxLength={300}
            placeholder="linkedin.com/in/…"
            defaultValue={addressText(contact.linkedin)}
            error={errors.linkedin}
          />
          <TextField
            label="GitHub"
            name="github"
            inputMode="url"
            maxLength={300}
            placeholder="github.com/…"
            defaultValue={addressText(contact.github)}
            error={errors.github}
          />
          <TextField
            label="Portofolio atau situs"
            name="portfolio"
            inputMode="url"
            maxLength={300}
            placeholder="Contoh: namamu.com"
            defaultValue={addressText(contact.portfolio)}
            error={errors.portfolio}
          />
        </>
      )}
    </EditForm>
  );
}

type Action = ComponentProps<typeof EditForm>["action"];

export function SummaryForm({
  summary,
  action = saveSummary,
}: {
  summary?: string;
  action?: Action;
}) {
  return (
    <EditForm action={action} canCancel>
      {(errors) => (
        <TextArea
          label="Tentang kamu dan magang yang dicari"
          name="title"
          maxLength={1000}
          defaultValue={summary}
          error={errors.title}
          style={{ minHeight: 200 }}
        />
      )}
    </EditForm>
  );
}

export function DatedForm({
  kind,
  section: sectionName,
  item,
  thisMonth,
  cvAction,
}: {
  kind: DatedKind;
  section?: string;
  item?: Omit<ProfileItem, "id" | "userId" | "deletedAt" | "kind"> & {
    id?: number;
  };
  thisMonth: string;
  // Untuk isi dari CV yang belum disimpan
  cvAction?: Action;
}) {
  const section = datedSections[kind];
  const [startMonth, setStartMonth] = useState(
    item?.startMonth?.slice(0, 7) ?? "",
  );
  const [endMonth, setEndMonth] = useState(item?.endMonth?.slice(0, 7) ?? "");
  const [isCurrent, setIsCurrent] = useState(item?.isCurrent ?? false);

  return (
    <EditForm
      action={cvAction ?? saveDatedItem.bind(null, kind)}
      canCancel={!item?.id}
    >
      {(errors) => {
        const location = section.hasLocation && (
          <TextField
            label={cvAction ? "Kota (boleh kosong)" : "Kota"}
            name="location"
            maxLength={60}
            defaultValue={item?.location ?? ""}
            error={errors.location}
          />
        );
        const subtitle = section.subtitle && (
          <TextField
            label={section.subtitle.label}
            name="subtitle"
            maxLength={150}
            defaultValue={item?.subtitle ?? ""}
            error={errors.subtitle}
          />
        );
        return (
          <>
            {item?.id && <input type="hidden" name="id" value={item.id} />}
            {sectionName && (
              <input type="hidden" name="section" value={sectionName} />
            )}
            <TextField
              label={section.title.label}
              name="title"
              maxLength={150}
              defaultValue={item?.title}
              error={errors.title}
            />
            {section.hasGpa ? (
              <>
                {subtitle}
                <div className={row}>
                  {location}
                  <TextField
                    label="IPK (boleh kosong)"
                    name="gpa"
                    inputMode="decimal"
                    maxLength={4}
                    defaultValue={item?.gpa ?? ""}
                    error={errors.gpa}
                  />
                </div>
              </>
            ) : (
              subtitle && (
                <div className={row}>
                  {subtitle}
                  {location}
                </div>
              )
            )}
            {section.hasUrl && (
              <TextField
                label="Tautan (boleh kosong)"
                name="url"
                inputMode="url"
                maxLength={300}
                placeholder="github.com/…"
                defaultValue={addressText(item?.url)}
                error={errors.url}
              />
            )}
            <div className="flex flex-col gap-1">
              <div className={row}>
                <MonthField
                  label="Mulai"
                  name="startMonth"
                  value={startMonth}
                  onChange={setStartMonth}
                  thisMonth={thisMonth}
                  error={errors.startMonth}
                />
                <MonthField
                  label={
                    section.isPeriodOptional
                      ? "Selesai (boleh kosong)"
                      : "Selesai"
                  }
                  name="endMonth"
                  value={endMonth}
                  onChange={setEndMonth}
                  min={startMonth}
                  thisMonth={thisMonth}
                  isCurrent={isCurrent}
                  error={errors.endMonth}
                />
              </div>
              <Checkbox
                label={section.current}
                name="isCurrent"
                checked={isCurrent}
                onChange={(event) => setIsCurrent(event.target.checked)}
              />
            </div>
            {section.hasPoints && (
              <div className="flex flex-col gap-1.5">
                <PointsInput
                  label="Penjelasan"
                  name="bullets"
                  defaultValue={item?.bullets}
                  error={errors.bullets}
                />
                <p className="text-ink-muted text-small">
                  Tekan Enter untuk menambah poin baru.
                </p>
              </div>
            )}
          </>
        );
      }}
    </EditForm>
  );
}

type Language = { key: number; id?: number; title: string; subtitle: string };

export function LanguageForm({
  languages: savedLanguages,
}: {
  languages: ProfileItem[];
}) {
  // Bahasa yang baru muncul saat panelnya terbuka, misalnya karena diurungkan, tidak boleh dianggap dihapus
  const [languages] = useState(savedLanguages);
  const nextKey = useRef(languages.length + 1);
  const [rows, setRows] = useState<Language[]>(
    languages.length === 0
      ? [{ key: 0, title: "", subtitle: "" }]
      : languages.map(({ id, title, subtitle }, key) => ({
          key,
          id,
          title,
          subtitle: subtitle ?? "",
        })),
  );
  const addButton = useRef<HTMLButtonElement>(null);
  const deleted = languages.filter(
    ({ id }) => !rows.some((row) => row.id === id),
  );
  const { offerUndo } = useDeletionMessage(
    deleted.map(({ id }) => id),
    joinNames(deleted.map(({ title }) => title)),
  );

  return (
    <EditForm
      action={saveLanguageList}
      canCancel
      onSaved={() => {
        if (deleted.length > 0) offerUndo();
      }}
    >
      {(errors) => (
        <>
          {deleted.map(({ id }) => (
            <input key={id} type="hidden" name="deletedId" value={id} />
          ))}
          {rows.map(({ key, id, title, subtitle }, index) => (
            <div key={key} className={row}>
              <input type="hidden" name="key" value={key} />
              <input type="hidden" name="id" value={id ?? ""} />
              <TextField
                label="Bahasa"
                name="title"
                maxLength={60}
                placeholder="Contoh: Inggris"
                defaultValue={title}
                autoFocus={key > languages.length}
                error={errors[`title-${key}`]}
              />
              <TextField
                label="Kemampuan"
                name="subtitle"
                maxLength={60}
                placeholder="Contoh: Menengah"
                defaultValue={subtitle}
                error={errors[`subtitle-${key}`]}
              />
              <button
                type="button"
                aria-label={`Hapus ${title || `bahasa ke-${index + 1}`}`}
                onClick={() => {
                  setRows(rows.filter((other) => other.key !== key));
                  addButton.current?.focus();
                }}
                className="-mx-1.5 mt-[29px] flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-danger"
              >
                <IconTrash size={20} aria-hidden />
              </button>
            </div>
          ))}
          <button
            ref={addButton}
            type="button"
            onClick={() => {
              setRows([
                ...rows,
                { key: nextKey.current++, title: "", subtitle: "" },
              ]);
            }}
            className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-control border border-field border-dashed font-bold"
          >
            <IconPlus size={20} aria-hidden />
            Tambah bahasa
          </button>
        </>
      )}
    </EditForm>
  );
}
