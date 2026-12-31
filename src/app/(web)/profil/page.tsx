import { IconPlus, IconTrash, IconUser, IconX } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import {
  listProfileItems,
  listSkillSuggestions,
  type ProfileItem,
} from "@/db/profile";
import { getSession } from "@/lib/auth";
import {
  type DatedKind,
  datedSections,
  itemText,
  joinNames,
  mainKinds,
} from "@/lib/profile";
import { dateInWib } from "@/lib/wib";
import { AddSkill, addButtonStyle } from "./choices";
import { CvPanel } from "./cv-panel";
import { DeleteButton } from "./delete-button";
import { EditPanel } from "./edit-panel";
import { DatedForm, LanguageForm, SummaryForm } from "./forms";
import { Pill, pillButtonStyle } from "./pill";
import { editStyle, Row, trashStyle } from "./row";

export const metadata: Metadata = { title: "Profil" };

const cardStyle =
  "flex flex-col gap-6 rounded-card border border-line bg-panel px-5 pt-7 pb-8 lg:px-8";
const dangerStyle =
  "flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-control font-bold text-danger";

function DeleteIcon({ ids, name }: { ids: number[]; name: string }) {
  return (
    <DeleteButton
      ids={ids}
      name={name}
      aria-label={`Hapus ${name}`}
      className={trashStyle}
    >
      <IconTrash size={20} aria-hidden />
    </DeleteButton>
  );
}

function SkillPill({ skill: { id, title } }: { skill: ProfileItem }) {
  return (
    <Pill name={title}>
      <DeleteButton
        ids={[id]}
        name={title}
        aria-label={`Hapus ${title}`}
        className={pillButtonStyle}
      >
        <IconX size={16} aria-hidden />
      </DeleteButton>
    </Pill>
  );
}

function DatedSection({
  id,
  kind,
  section,
  items,
  thisMonth,
}: {
  id: string;
  kind: DatedKind;
  section?: string;
  items: ProfileItem[];
  thisMonth: string;
}) {
  const { deleteText } = datedSections[kind];
  const heading = section ?? datedSections[kind].heading;
  const name = heading.toLowerCase();

  return (
    <section>
      <div className="flex items-center gap-3">
        <h3 className="flex-1 text-subtitle">{heading}</h3>
        <EditPanel
          id={`${id}-new`}
          title={`Tambah ${name}`}
          button={{
            "aria-label": `Tambah ${name}`,
            className: addButtonStyle,
            children: <IconPlus size={18} aria-hidden />,
          }}
        >
          <DatedForm kind={kind} section={section} thisMonth={thisMonth} />
        </EditPanel>
      </div>
      {items.length === 0 && <Row />}
      {items.map((item) => (
        <Row key={item.id} name={item.title} text={itemText(item)}>
          <EditPanel
            id={`item-${item.id}`}
            title={`Ubah ${name}`}
            button={{
              "aria-label": `Ubah ${item.title}`,
              className: editStyle,
              children: "Ubah",
            }}
          >
            <div className="flex flex-col gap-2">
              <DatedForm
                kind={kind}
                section={section}
                item={item}
                thisMonth={thisMonth}
              />
              <DeleteButton
                ids={[item.id]}
                name={item.title}
                className={dangerStyle}
              >
                <IconTrash size={20} aria-hidden />
                {deleteText}
              </DeleteButton>
            </div>
          </EditPanel>
          <DeleteIcon ids={[item.id]} name={item.title} />
        </Row>
      ))}
    </section>
  );
}

function Languages({ items }: { items: ProfileItem[] }) {
  const name = joinNames(items.map(({ title }) => title));

  return (
    <section>
      <div className="flex items-center gap-3">
        <h3 className="flex-1 text-subtitle">Bahasa</h3>
        <EditPanel
          id="language-new"
          title="Tambah bahasa"
          button={{
            "aria-label": "Tambah bahasa",
            className: addButtonStyle,
            children: <IconPlus size={18} aria-hidden />,
          }}
        >
          <LanguageForm languages={[]} />
        </EditPanel>
      </div>
      {items.length === 0 ? (
        <Row />
      ) : (
        <Row
          name={name}
          text={items
            .map(({ subtitle }) => subtitle)
            .filter(Boolean)
            .join(", ")}
        >
          <EditPanel
            id="language-edit"
            title="Bahasa"
            button={{
              "aria-label": "Ubah bahasa",
              className: editStyle,
              children: "Ubah",
            }}
          >
            <LanguageForm languages={items} />
          </EditPanel>
          <DeleteIcon ids={items.map(({ id }) => id)} name={name} />
        </Row>
      )}
    </section>
  );
}

async function Profile({ userId }: { userId: string }) {
  const [items, suggestions] = await Promise.all([
    listProfileItems(userId),
    listSkillSuggestions(),
  ]);
  const itemsOf = (kind: ProfileItem["kind"]) =>
    items.filter((item) => item.kind === kind);
  const thisMonth = dateInWib(new Date()).slice(0, 7);
  const skills = itemsOf("skill");
  const [summary] = itemsOf("summary");
  const customSections = Map.groupBy(
    itemsOf("custom").toSorted((one, other) => one.id - other.id),
    ({ section }) => section ?? "",
  );
  const suggested = suggestions.filter(
    (skill) => !skills.some(({ title }) => title === skill),
  );

  return (
    <div className="flex flex-col gap-6">
      <section className={cardStyle}>
        <div>
          <h2 className="text-title">Untuk mencocokkan lowongan</h2>
          <p className="mt-0.5 text-ink-muted">
            Lowongan yang paling cocok muncul di atas.
          </p>
        </div>
        <section>
          <h3 className="text-subtitle">Keahlian</h3>
          <div className="mt-2.5 flex min-h-8 flex-wrap items-center gap-2">
            {skills.length === 0 ? (
              <p className="mr-1 text-ink-muted">Belum ada keahlian</p>
            ) : (
              <ul className="contents">
                {skills.map((skill) => (
                  <SkillPill key={skill.id} skill={skill} />
                ))}
              </ul>
            )}
            <AddSkill suggestions={suggested} />
          </div>
        </section>
      </section>
      <section className={cardStyle}>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <h2 className="text-title">Isi CV</h2>
            <p className="mt-0.5 text-ink-muted">
              Bisa diisi dari CV-mu, dan diubah kapan saja.
            </p>
          </div>
          <CvPanel
            listedSkills={suggestions}
            thisMonth={thisMonth}
            hasSummary={summary !== undefined}
          />
        </div>
        <section>
          <h3 className="text-subtitle">Ringkasan</h3>
          <div className="flex items-center gap-3 border-line border-b py-3">
            <p
              className={`min-w-0 flex-1 whitespace-pre-line wrap-anywhere ${summary ? "" : "text-ink-muted"}`}
            >
              {summary?.title ?? "Belum diisi"}
            </p>
            <EditPanel
              id="summary"
              title="Ringkasan"
              text="Dua atau tiga kalimat sudah cukup."
              button={{
                "aria-label": summary ? "Ubah ringkasan" : "Isi ringkasan",
                className: editStyle,
                children: summary ? "Ubah" : "Isi",
              }}
            >
              <SummaryForm summary={summary?.title} />
            </EditPanel>
            {summary && <DeleteIcon ids={[summary.id]} name="Ringkasan" />}
          </div>
        </section>
        {mainKinds.map((kind) => (
          <DatedSection
            key={kind}
            id={kind}
            kind={kind}
            items={itemsOf(kind)}
            thisMonth={thisMonth}
          />
        ))}
        <Languages items={itemsOf("language")} />
        {[...customSections].map(([section, sectionItems]) => (
          <DatedSection
            key={section}
            id={`custom-${sectionItems[0].id}`}
            kind="custom"
            section={section}
            items={sectionItems}
            thisMonth={thisMonth}
          />
        ))}
      </section>
    </div>
  );
}

export default async function ProfilePage() {
  const login = await getSession();

  return (
    <main className="flex-1 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
        Profil
      </h1>
      <p
        className={`mt-1.5 text-ink-muted wrap-anywhere ${login ? "mb-7" : "mb-6"}`}
      >
        {login
          ? [login.user.name, login.user.email].filter(Boolean).join(", ")
          : "Keahlianmu untuk mengurutkan lowongan."}
      </p>
      {login ? (
        <Profile userId={login.user.id} />
      ) : (
        <EmptyState
          icon={<IconUser size={30} aria-hidden />}
          title="Masuk untuk mengisi profil"
          text="Dengan profil, lowongan yang paling cocok muncul di atas."
        >
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="flex h-12 items-center rounded-control border-[1.5px] border-ink px-5 font-bold"
            >
              Lihat lowongan
            </Link>
            <Link
              href="/masuk?kembali=/profil"
              className="flex h-12 items-center rounded-control bg-ink px-5 font-bold text-panel"
            >
              Masuk atau daftar
            </Link>
          </div>
        </EmptyState>
      )}
    </main>
  );
}
