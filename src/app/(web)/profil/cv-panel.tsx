"use client";

import { IconTrash, IconUpload, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { buttonStyle, TextField } from "@/app/admin/fields";
import type { FormState } from "@/app/admin/use-admin-form";
import { useSetMessage } from "@/components/messages";
import { datedSections, emptyCvItem, itemText, joinNames } from "@/lib/profile";
import type { cvItemErrors } from "@/lib/profile-form";
import type { CvItem, CvResult } from "@/lib/read-cv";
import { track } from "@/lib/track";
import { saveCv } from "./actions";
import { SkillForm } from "./choices";
import { EditForm, EditPanel } from "./edit-panel";
import { DatedForm, SummaryForm } from "./forms";
import { growingButton } from "./growing-button";
import { Pill, pillButtonStyle } from "./pill";
import { editStyle, Row, trashStyle } from "./row";

type Check = typeof cvItemErrors;
type ReadCv = { result: CvResult; check: Check };

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_MS = 20_000;
const MESSAGE_ID = "isi-dari-cv";
const DRAFT_TEXT = "Baru tersimpan setelah kamu menekan Simpan profil.";

function readInWorker(file: File, listedSkills: string[]) {
  const worker = new Worker(new URL("@/lib/cv-worker.ts", import.meta.url));
  return new Promise<{ result?: CvResult | false; error?: string }>(
    (resolve, reject) => {
      // pdf.js juga mengirim pesannya sendiri dari sana
      worker.onmessage = ({ data }) => {
        if ("result" in data || "error" in data) resolve(data);
      };
      worker.onerror = reject;
      setTimeout(resolve, MAX_MS, { error: "TimeoutError" });
      worker.postMessage({ file, listedSkills });
    },
  ).finally(() => worker.terminate());
}

// Dibaca di browser, jadi filenya tidak pernah sampai ke server
async function readFile(
  file: File,
  listedSkills: string[],
): Promise<ReadCv | string> {
  if (file.size > MAX_BYTES) {
    return "Filenya lebih dari 5 MB. Kecilkan dulu, lalu coba lagi.";
  }
  try {
    if (!(await file.slice(0, 1024).text()).includes("%PDF-")) {
      return "File ini bukan PDF. Simpan CV-mu sebagai PDF, lalu coba lagi.";
    }
    const [{ cvItemErrors }, { result, error: name }] = await Promise.all([
      import("@/lib/profile-form"),
      readInWorker(file, listedSkills),
    ]);
    if (result === false) {
      return "CV ini berupa gambar, jadi tulisannya tidak bisa dibaca. Coba CV lain, atau isi sendiri.";
    }
    if (result) {
      return result.skills.length > 0 || result.items.length > 0
        ? { result, check: cvItemErrors }
        : "Tidak ada isi profil yang ditemukan di file ini. Coba CV lain, atau isi sendiri.";
    }
    if (name === "PasswordException") {
      return "CV ini dikunci kata sandi. Buka dulu kuncinya, lalu coba lagi.";
    }
    if (name === "QuotaExceededError") {
      return "CV ini lebih dari 10 halaman. Pakai versi yang lebih pendek, lalu coba lagi.";
    }
    if (name === "TimeoutError") {
      return "CV ini terlalu lama dibaca. Coba lagi, pakai versi yang lebih sederhana, atau isi sendiri.";
    }
    if (name === "InvalidPDFException") {
      return "File PDF ini rusak. Coba unduh atau simpan ulang CV-mu.";
    }
  } catch {}
  return "CV-mu gagal dibaca. Periksa internetmu dan coba lagi, atau isi sendiri.";
}

function UploadForm({
  listedSkills,
  onRead,
}: {
  listedSkills: string[];
  onRead: (read: ReadCv) => void;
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
    track("scan CV mulai");
    const result = await readFile(file, listedSkills);
    if (!isShown.current) return;
    setIsReading(false);
    if (typeof result === "string") setError(result);
    else {
      track("scan CV selesai");
      onRead(result);
    }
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

type Draft = CvItem & { key: number };

function DraftForm({
  item,
  check,
  thisMonth,
  onSave,
}: {
  item: CvItem;
  check: Check;
  thisMonth: string;
  onSave: (item: CvItem) => void;
}) {
  const { kind } = item;

  async function save(_previous: FormState, form: FormData) {
    const startMonth = String(form.get("startMonth") ?? "");
    const changed = {
      ...item,
      ...Object.fromEntries(form),
      startMonth,
      endMonth: String(form.get("endMonth") ?? ""),
      isCurrent: form.has("isCurrent"),
      bullets: form.getAll("bullets").map(String).filter(Boolean),
      writtenPeriod: startMonth ? "" : item.writtenPeriod,
    };
    const errors = check(changed);
    if (!errors) onSave(changed);
    return errors ?? {};
  }

  if (kind === "summary") {
    return <SummaryForm summary={item.title} action={save} />;
  }
  if (kind === "language") {
    return (
      <EditForm action={save} canCancel>
        {(errors) => (
          <div className="flex items-start gap-3">
            <TextField
              label="Bahasa"
              name="title"
              maxLength={60}
              defaultValue={item.title}
              error={errors.title}
            />
            <TextField
              label="Kemampuan"
              name="subtitle"
              maxLength={60}
              placeholder="Contoh: Menengah"
              defaultValue={item.subtitle}
              error={errors.subtitle}
            />
          </div>
        )}
      </EditForm>
    );
  }
  return (
    <DatedForm
      kind={kind}
      section={item.section}
      item={item}
      thisMonth={thisMonth}
      cvAction={save}
    />
  );
}

const headings = {
  summary: "Ringkasan",
  education: datedSections.education.heading,
  experience: datedSections.experience.heading,
  project: datedSections.project.heading,
  organization: datedSections.organization.heading,
  language: "Bahasa",
};
const kinds = [...Object.keys(headings), "custom"];
const headingOf = ({ kind, section }: CvItem) =>
  kind === "custom" ? section : headings[kind];

function ReviewForm({
  result,
  check,
  suggestions,
  thisMonth,
  hasSummary,
}: {
  result: CvResult;
  check: Check;
  suggestions: string[];
  thisMonth: string;
  hasSummary: boolean;
}) {
  const setMessage = useSetMessage();
  const [skills, setSkills] = useState(result.skills);
  // Ringkasan yang sudah ada di profil tidak ditimpa
  const [items, setItems] = useState<Draft[]>(() =>
    result.items
      .map((item, key) => ({ ...item, key }))
      .filter(({ kind }) => kind !== "summary" || !hasSummary),
  );
  const nextKey = useRef(result.items.length);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => heading.current?.focus(), []);

  // Bagian yang ditemukan tetap tampil, walaupun semua isinya lalu dihapus
  const sections = result.items
    .filter(
      (item, index, all) =>
        all.findIndex((other) => headingOf(other) === headingOf(item)) ===
          index && !(item.kind === "summary" && hasSummary),
    )
    .toSorted(
      (one, other) => kinds.indexOf(one.kind) - kinds.indexOf(other.kind),
    )
    .map((first) => ({ name: headingOf(first), first }));
  const missing = [
    ...(result.skills.length === 0 ? ["Keahlian"] : []),
    ...Object.values(headings).filter(
      (name) => !result.items.some((item) => headingOf(item) === name),
    ),
  ].map((name, index) => (index === 0 ? name : name.toLowerCase()));

  const note = [
    missing.length > 0 &&
      `${joinNames(missing)} tidak ditemukan. Kamu bisa mengisinya nanti di Profil.`,
    hasSummary &&
      result.items.some(({ kind }) => kind === "summary") &&
      "Ringkasan di CV tidak dipakai, karena di profilmu sudah ada.",
  ]
    .filter(Boolean)
    .join(" ");

  async function save() {
    if (items.some(check)) {
      list.current
        ?.querySelector<HTMLElement>("[data-invalid] button")
        ?.focus();
      return { message: "Ada isian yang perlu diperbaiki." };
    }
    setMessage(MESSAGE_ID);
    const answer = await saveCv({ skills, items });
    if (answer?.skipped?.length) {
      setMessage(MESSAGE_ID, {
        kind: "info",
        text: `Sudah ada di Profil, jadi tidak ditambahkan lagi: ${joinNames(answer.skipped)}.`,
      });
    }
    return answer;
  }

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
      <div ref={list} className="contents">
        {sections.map(({ name, first }, order) => (
          <section key={name}>
            <div className="flex items-center gap-3">
              <h3 tabIndex={-1} className="flex-1 text-subtitle outline-none">
                {name}
              </h3>
              {first.kind !== "summary" && (
                <EditPanel
                  id={`cv-new-${order}`}
                  title={`Tambah ${name.toLowerCase()}`}
                  text={DRAFT_TEXT}
                  button={growingButton(`Tambah ${name.toLowerCase()}`)}
                >
                  <DraftForm
                    item={{
                      ...emptyCvItem,
                      kind: first.kind,
                      section: first.section,
                    }}
                    check={check}
                    thisMonth={thisMonth}
                    onSave={(item) =>
                      setItems([...items, { ...item, key: nextKey.current++ }])
                    }
                  />
                </EditPanel>
              )}
            </div>
            {items
              .filter((item) => headingOf(item) === name)
              .map((item) => {
                const { key, kind, title, bullets, writtenPeriod } = item;
                const isSummary = kind === "summary";
                return (
                  <Row
                    key={key}
                    name={isSummary ? undefined : title}
                    text={
                      isSummary
                        ? title
                        : [
                            itemText(item),
                            writtenPeriod &&
                              `di CV tertulis ${writtenPeriod} (tidak ikut disimpan)`,
                            bullets.length > 0 &&
                              `${bullets.length} poin penjelasan`,
                          ]
                            .filter(Boolean)
                            .join(", ")
                    }
                    error={Object.values(check(item)?.fields ?? {}).at(-1)}
                  >
                    <EditPanel
                      id={`cv-item-${key}`}
                      title={`Ubah ${name.toLowerCase()}`}
                      text={DRAFT_TEXT}
                      button={{
                        "aria-label": `Ubah ${isSummary ? "ringkasan" : title}`,
                        className: editStyle,
                        children: "Ubah",
                      }}
                    >
                      <DraftForm
                        item={item}
                        check={check}
                        thisMonth={thisMonth}
                        onSave={(changed) =>
                          setItems(
                            items.map((other) =>
                              other.key === key ? { ...changed, key } : other,
                            ),
                          )
                        }
                      />
                    </EditPanel>
                    <button
                      type="button"
                      aria-label={`Hapus ${isSummary ? "ringkasan" : title}`}
                      onClick={(event) => {
                        event.currentTarget
                          .closest("section")
                          ?.querySelector("h3")
                          ?.focus();
                        setItems(items.filter((other) => other.key !== key));
                      }}
                      className={trashStyle}
                    >
                      <IconTrash size={20} aria-hidden />
                    </button>
                  </Row>
                );
              })}
          </section>
        ))}
      </div>
      {result.unclear.length > 0 && (
        <section>
          <h3 className="text-subtitle">Belum jelas masuk bagian mana</h3>
          <p className="mt-0.5 text-ink-muted text-small">
            Teks ini tidak ikut disimpan. Kalau penting, tambahkan ke bagian
            yang cocok.
          </p>
          {result.unclear.map(({ heading, lines }, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: urutannya tidak pernah berubah
              key={index}
              className="border-line border-b py-3 wrap-anywhere"
            >
              <p className="text-ink-muted text-small">
                {heading ? `Di bagian ${heading}` : "Tanpa judul bagian"}
              </p>
              <p className="whitespace-pre-line">
                {lines.join("\n") || "Isinya tidak terbaca."}
              </p>
            </div>
          ))}
        </section>
      )}
      <EditForm
        action={save}
        saveText="Simpan profil"
        cancelText="Buang hasil ini"
      >
        {() => note && <p className="text-ink-muted">{note}</p>}
      </EditForm>
    </>
  );
}

export function CvPanel({
  listedSkills,
  thisMonth,
  hasSummary,
}: {
  listedSkills: string[];
  thisMonth: string;
  hasSummary: boolean;
}) {
  const [read, setRead] = useState<ReadCv | null>(null);

  return (
    <EditPanel
      id="cv"
      title={read ? "Periksa dulu, sudah benar?" : "Isi profil dari CV"}
      text={
        read
          ? "Ini yang terbaca dari CV-mu. Ubah atau hapus yang keliru, lalu simpan."
          : "Keahlian, pendidikan, dan pengalamanmu dibaca dari CV, lalu kamu periksa dulu."
      }
      button={{
        className: `${buttonStyle.outline} shrink-0`,
        onClick: () => setRead(null),
        children: "Isi dari CV",
      }}
    >
      {read ? (
        <ReviewForm
          {...read}
          suggestions={listedSkills}
          thisMonth={thisMonth}
          hasSummary={hasSummary}
        />
      ) : (
        <UploadForm listedSkills={listedSkills} onRead={setRead} />
      )}
    </EditPanel>
  );
}
