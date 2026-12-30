"use client";

import { IconPlus, IconTrash, IconUpload, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { buttonStyle, Checkbox, TextField } from "@/app/admin/fields";
import type { CvItem, CvResult } from "@/lib/read-cv";
import { saveCv } from "./actions";
import { addButtonStyle, SkillForm } from "./choices";
import { EditForm, EditPanel } from "./edit-panel";
import { MonthField } from "./month-field";
import { Pill, pillButtonStyle } from "./pill";

const MAX_BYTES = 5 * 1024 * 1024;

// Dibaca di browser, jadi filenya tidak pernah sampai ke server
async function readFile(
  file: File,
  listedSkills: string[],
): Promise<CvResult | string> {
  if (file.size > MAX_BYTES) {
    return "Filenya lebih dari 5 MB. Kecilkan dulu, lalu coba lagi.";
  }
  try {
    if (!(await file.slice(0, 1024).text()).includes("%PDF-")) {
      return "File ini bukan PDF. Simpan CV-mu sebagai PDF, lalu coba lagi.";
    }
    const [{ readPdfLines }, { readCv }] = await Promise.all([
      import("@/lib/read-pdf"),
      import("@/lib/read-cv"),
    ]);
    const lines = await readPdfLines(file);
    if (lines.length === 0) {
      return "CV ini berupa gambar, jadi tulisannya tidak bisa dibaca. Coba CV lain, atau isi sendiri.";
    }
    const result = readCv(lines, listedSkills);
    return result.skills.length > 0 ||
      result.education ||
      result.experiences.length > 0
      ? result
      : "Keahlian, pendidikan, dan pengalamanmu tidak ditemukan di file ini. Coba CV lain, atau isi sendiri.";
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") {
      return "CV ini dikunci kata sandi. Buka dulu kuncinya, lalu coba lagi.";
    }
    return name === "InvalidPDFException"
      ? "File PDF ini rusak. Coba unduh atau simpan ulang CV-mu."
      : "CV-mu gagal dibaca. Periksa internetmu dan coba lagi, atau isi sendiri.";
  }
}

function UploadForm({
  listedSkills,
  onRead,
}: {
  listedSkills: string[];
  onRead: (result: CvResult) => void;
}) {
  const [isReading, setIsReading] = useState(false);
  const [isOver, setIsOver] = useState(false);
  const [error, setError] = useState("");
  const isShown = useRef(true);

  useEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);

  async function read(file?: File) {
    if (!file || isReading) return;
    setIsReading(true);
    setError("");
    const result = await readFile(file, listedSkills);
    if (!isShown.current) return;
    setIsReading(false);
    if (typeof result === "string") setError(result);
    else onRead(result);
  }

  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: file juga bisa dipilih lewat tombol di dalamnya */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsOver(false);
          read(event.dataTransfer.files[0]);
        }}
        className={`flex flex-col items-center gap-3.5 rounded-card border-[1.5px] border-field border-dashed px-5 py-9 text-center ${isOver ? "bg-cream" : "bg-page"}`}
      >
        <IconUpload size={32} aria-hidden className="text-stone-dark" />
        <p className="font-bold">Tarik CV ke sini, atau pilih filenya</p>
        <p className="text-ink-muted text-small">PDF, maksimal 5 MB</p>
        <label
          className={`${buttonStyle.main} outline-ink outline-offset-2 has-disabled:cursor-default has-disabled:opacity-50 has-focus-visible:outline-2`}
        >
          {isReading ? "Membaca CV…" : "Pilih file CV"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={isReading}
            onChange={(event) => {
              read(event.target.files?.[0]);
              // Supaya file yang sama bisa dipilih lagi
              event.target.value = "";
            }}
            className="sr-only"
          />
        </label>
      </div>
      <p role="status" className="font-bold text-danger empty:hidden">
        {error}
      </p>
      <p className="text-ink-muted">
        File CV dihapus setelah dibaca. Nomor HP dan alamatmu tidak ikut
        disimpan.
      </p>
      <button
        type="button"
        onClick={(event) => event.currentTarget.closest("dialog")?.close()}
        className={buttonStyle.outline}
      >
        Isi sendiri saja
      </button>
    </>
  );
}

function Period({
  item,
  name,
  thisMonth,
  errors,
}: {
  item?: CvItem;
  name: string;
  thisMonth: string;
  errors: Record<string, string>;
}) {
  const [startMonth, setStartMonth] = useState(item?.startMonth ?? "");
  const [endMonth, setEndMonth] = useState(item?.endMonth ?? "");
  const [isCurrent, setIsCurrent] = useState(item?.isCurrent ?? false);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-3">
        <MonthField
          label="Mulai"
          name={`startMonth-${name}`}
          value={startMonth}
          onChange={setStartMonth}
          thisMonth={thisMonth}
          error={errors[`startMonth-${name}`]}
        />
        <MonthField
          label="Selesai"
          name={`endMonth-${name}`}
          value={endMonth}
          onChange={setEndMonth}
          min={startMonth}
          thisMonth={thisMonth}
          isCurrent={isCurrent}
          error={errors[`endMonth-${name}`]}
        />
      </div>
      <Checkbox
        label="Saya masih di sini"
        name={`isCurrent-${name}`}
        checked={isCurrent}
        onChange={(event) => setIsCurrent(event.target.checked)}
      />
    </div>
  );
}

function ReviewForm({
  result,
  suggestions,
  thisMonth,
}: {
  result: CvResult;
  suggestions: string[];
  thisMonth: string;
}) {
  const [skills, setSkills] = useState(result.skills);
  const [rows, setRows] = useState<{ key: number; item?: CvItem }[]>(
    result.experiences.map((item, key) => ({ key, item })),
  );
  const nextKey = useRef(rows.length);
  const heading = useRef<HTMLHeadingElement>(null);
  const addExperience = useRef<HTMLButtonElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <>
      <section>
        <h3 ref={heading} tabIndex={-1} className="text-subtitle outline-none">
          {skills.length > 0
            ? `${skills.length} keahlian ditemukan`
            : "Belum ada keahlian"}
        </h3>
        <div className="mt-2.5 flex min-h-8 flex-wrap items-center gap-2">
          <ul className="contents">
            {skills.map((skill) => (
              <Pill key={skill} name={skill}>
                <button
                  type="button"
                  aria-label={`Hapus ${skill}`}
                  onClick={() => {
                    setSkills(skills.filter((other) => other !== skill));
                    heading.current?.focus();
                  }}
                  className={pillButtonStyle}
                >
                  <IconX size={16} aria-hidden />
                </button>
              </Pill>
            ))}
          </ul>
          <SkillForm
            suggestions={suggestions}
            action={(form) => {
              const added = String(form.get("title")).trim();
              const isListed = skills.some(
                (skill) => skill.toLowerCase() === added.toLowerCase(),
              );
              if (added && !isListed) setSkills([...skills, added]);
            }}
          />
        </div>
      </section>
      <EditForm
        action={saveCv}
        saveText="Simpan profil"
        cancelText="Buang hasil ini"
      >
        {(errors) => (
          <>
            {skills.map((skill) => (
              <input key={skill} type="hidden" name="skill" value={skill} />
            ))}
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Pendidikan</legend>
              <div className="flex items-start gap-3">
                <TextField
                  label="Kampus"
                  name="title-education"
                  maxLength={150}
                  defaultValue={result.education?.title}
                  error={errors["title-education"]}
                />
                <TextField
                  label="Jurusan"
                  name="subtitle-education"
                  maxLength={150}
                  defaultValue={result.education?.subtitle}
                  error={errors["subtitle-education"]}
                />
              </div>
              <Period
                item={result.education}
                name="education"
                thisMonth={thisMonth}
                errors={errors}
              />
            </fieldset>
            <section className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <h3 className="flex-1 text-subtitle">Pengalaman</h3>
                <button
                  ref={addExperience}
                  type="button"
                  aria-label="Tambah pengalaman"
                  onClick={() => setRows([...rows, { key: nextKey.current++ }])}
                  className={addButtonStyle}
                >
                  <IconPlus size={18} aria-hidden />
                </button>
              </div>
              {rows.map(({ key, item }, index) => (
                <fieldset
                  key={key}
                  className="flex flex-col gap-3 not-first-of-type:border-line not-first-of-type:border-t not-first-of-type:pt-4"
                >
                  <legend className="sr-only">Pengalaman {index + 1}</legend>
                  <input type="hidden" name="key" value={key} />
                  <div className="flex items-start gap-3">
                    <TextField
                      label="Posisi"
                      name={`title-${key}`}
                      maxLength={150}
                      defaultValue={item?.title}
                      autoFocus={!item}
                      error={errors[`title-${key}`]}
                    />
                    <button
                      type="button"
                      aria-label={`Hapus ${item?.title || `pengalaman ${index + 1}`}`}
                      onClick={() => {
                        setRows(rows.filter((other) => other.key !== key));
                        addExperience.current?.focus();
                      }}
                      className="-mx-1.5 mt-[29px] flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-danger"
                    >
                      <IconTrash size={20} aria-hidden />
                    </button>
                  </div>
                  <TextField
                    label="Tempat"
                    name={`subtitle-${key}`}
                    maxLength={150}
                    defaultValue={item?.subtitle}
                    error={errors[`subtitle-${key}`]}
                  />
                  <Period
                    item={item}
                    name={String(key)}
                    thisMonth={thisMonth}
                    errors={errors}
                  />
                </fieldset>
              ))}
            </section>
          </>
        )}
      </EditForm>
    </>
  );
}

export function CvPanel({
  listedSkills,
  thisMonth,
}: {
  listedSkills: string[];
  thisMonth: string;
}) {
  const [result, setResult] = useState<CvResult | null>(null);

  return (
    <EditPanel
      id="cv"
      title={result ? "Periksa dulu, sudah benar?" : "Isi profil dari CV"}
      text={
        result
          ? "Ini yang terbaca dari CV-mu. Ubah yang keliru, lalu simpan."
          : "Keahlian, pendidikan, dan pengalamanmu dibaca dari CV, lalu kamu periksa dulu."
      }
      button={{
        className: `${buttonStyle.outline} shrink-0`,
        onClick: () => setResult(null),
        children: "Isi dari CV",
      }}
    >
      {result ? (
        <ReviewForm
          result={result}
          suggestions={listedSkills}
          thisMonth={thisMonth}
        />
      ) : (
        <UploadForm listedSkills={listedSkills} onRead={setResult} />
      )}
    </EditPanel>
  );
}
