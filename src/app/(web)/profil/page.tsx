import { IconPlus, IconTrash, IconUser, IconX } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  getContact,
  listProfileItems,
  listSkillSuggestions,
  type ProfileItem,
} from "@/db/profile";
import { getSession } from "@/lib/auth";
import { roleGroupText } from "@/lib/job-text";
import {
  contactText,
  type DatedKind,
  datedSections,
  joinNames,
  periodText,
} from "@/lib/profile";
import { dateInWib } from "@/lib/wib";
import { AddRole, AddSkill, addButtonStyle } from "./choices";
import { CvPanel } from "./cv-panel";
import { DeleteButton } from "./delete-button";
import { EditPanel } from "./edit-panel";
import { ContactForm, DatedForm, LanguageForm, SummaryForm } from "./forms";
import { Pill, pillButtonStyle } from "./pill";

export const metadata: Metadata = { title: "Profil" };

type User = { id: string; name: string; email: string };

const noContact = {
  city: "",
  phone: "",
  linkedin: "",
  github: "",
  portfolio: "",
};
const cardStyle =
  "flex flex-col gap-6 rounded-card border border-line bg-panel px-5 pt-7 pb-8 lg:px-8";
const editStyle =
  "relative shrink-0 cursor-pointer font-bold text-small underline after:absolute after:-inset-x-1 after:-inset-y-3";
const dangerStyle =
  "flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-control font-bold text-danger";
const EDIT_TEXT = "Perubahannya ikut muncul di CV.";

function Row({
  name,
  text,
  children,
}: {
  name?: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-line border-b py-3">
      <div className="min-w-0 flex-1 wrap-anywhere">
        {name && <p className="font-bold">{name}</p>}
        {text && <p className="text-ink-muted text-small">{text}</p>}
        {!name && !text && <p className="text-ink-muted">Belum diisi</p>}
      </div>
      {children}
    </div>
  );
}

function DeleteIcon({ ids, name }: { ids: number[]; name: string }) {
  return (
    <DeleteButton
      ids={ids}
      name={name}
      aria-label={`Hapus ${name}`}
      className="-mx-1.5 -my-2.5 flex size-11 cursor-pointer items-center justify-center rounded-control text-ink-muted"
    >
      <IconTrash size={20} aria-hidden />
    </DeleteButton>
  );
}

function ItemPill({
  item,
  name = item.title,
}: {
  item: ProfileItem;
  name?: string;
}) {
  return (
    <Pill name={name}>
      <DeleteButton
        ids={[item.id]}
        name={name}
        aria-label={`Hapus ${name}`}
        className={pillButtonStyle}
      >
        <IconX size={16} aria-hidden />
      </DeleteButton>
    </Pill>
  );
}

function DatedSection({
  kind,
  items,
  thisMonth,
}: {
  kind: DatedKind;
  items: ProfileItem[];
  thisMonth: string;
}) {
  const { heading, name, deleteText } = datedSections[kind];

  return (
    <section>
      <div className="flex items-center gap-3">
        <h3 className="flex-1 text-subtitle">{heading}</h3>
        <EditPanel
          id={`${kind}-new`}
          title={`Tambah ${name}`}
          text="Isinya ikut muncul di CV."
          button={{
            "aria-label": `Tambah ${name}`,
            className: addButtonStyle,
            children: <IconPlus size={18} aria-hidden />,
          }}
        >
          <DatedForm kind={kind} thisMonth={thisMonth} />
        </EditPanel>
      </div>
      {items.length === 0 && <Row />}
      {items.map((item) => (
        <Row
          key={item.id}
          name={item.title}
          text={[
            item.subtitle,
            item.gpa && `IPK ${item.gpa}`,
            item.startMonth && periodText(item.startMonth, item.endMonth),
          ]
            .filter(Boolean)
            .join(", ")}
        >
          <EditPanel
            id={`item-${item.id}`}
            title={`Ubah ${name}`}
            text={EDIT_TEXT}
            button={{
              "aria-label": `Ubah ${item.title}`,
              className: editStyle,
              children: "Ubah",
            }}
          >
            <div className="flex flex-col gap-2">
              <DatedForm kind={kind} item={item} thisMonth={thisMonth} />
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
  const text = "Tampil bersama keahlian di bagian akhir CV.";

  return (
    <section>
      <div className="flex items-center gap-3">
        <h3 className="flex-1 text-subtitle">Bahasa</h3>
        <EditPanel
          id="language-new"
          title="Tambah bahasa"
          text={text}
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
          text={items.map(({ subtitle }) => subtitle).join(", ")}
        >
          <EditPanel
            id="language-edit"
            title="Bahasa"
            text={text}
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

async function Profile({ user }: { user: User }) {
  const [saved, items, suggestions] = await Promise.all([
    getContact(user.id),
    listProfileItems(user.id),
    listSkillSuggestions(),
  ]);
  const itemsOf = (kind: ProfileItem["kind"]) =>
    items.filter((item) => item.kind === kind);
  const contact = {
    ...(saved ?? noContact),
    name: saved?.name || user.name,
    email: saved?.email || user.email,
  };
  const hasContact = [
    contact.city,
    contact.phone,
    contact.linkedin,
    contact.github,
    contact.portfolio,
  ].some(Boolean);
  const thisMonth = dateInWib(new Date()).slice(0, 7);
  const roles = itemsOf("target_role");
  const skills = itemsOf("skill");
  const [summary] = itemsOf("summary");
  const suggested = suggestions.filter(
    (skill) => !skills.some(({ title }) => title === skill),
  );

  return (
    <div className="flex flex-col gap-6">
      <section className={cardStyle}>
        <div>
          <h2 className="text-title">Untuk mencocokkan lowongan</h2>
          <p className="mt-0.5 text-ink-muted">
            Lowongan yang paling cocok muncul di atas. Keahlian juga masuk ke
            CV.
          </p>
        </div>
        <section>
          <h3 className="text-subtitle">Posisi yang dicari</h3>
          <div className="mt-2.5 flex min-h-8 flex-wrap items-center gap-2">
            {roles.length === 0 ? (
              <p className="mr-1 text-ink-muted">Belum ada posisi</p>
            ) : (
              <ul className="contents">
                {roles.map((role) => (
                  <ItemPill
                    key={role.id}
                    item={role}
                    name={
                      roleGroupText[role.title as keyof typeof roleGroupText]
                    }
                  />
                ))}
              </ul>
            )}
            <AddRole chosen={roles.map(({ title }) => title)} />
          </div>
        </section>
        <section>
          <h3 className="text-subtitle">Keahlian</h3>
          <div className="mt-2.5 flex min-h-8 flex-wrap items-center gap-2">
            {skills.length === 0 ? (
              <p className="mr-1 text-ink-muted">Belum ada keahlian</p>
            ) : (
              <ul className="contents">
                {skills.map((skill) => (
                  <ItemPill key={skill.id} item={skill} />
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
              Bagian dan urutannya sama dengan halaman CV.
            </p>
          </div>
          <CvPanel listedSkills={suggestions} thisMonth={thisMonth} />
        </div>
        <section>
          <h3 className="text-subtitle">Kontak</h3>
          <Row name={contact.email} text={contactText(contact)}>
            <EditPanel
              id="contact"
              title="Kontak"
              text="Tampil paling atas di CV. Yang kosong tidak ditampilkan."
              button={{
                "aria-label": hasContact ? "Ubah kontak" : "Lengkapi kontak",
                // Sejajar dengan “Ubah” di baris lain yang punya ikon hapus
                className: `${editStyle} ${hasContact ? "mr-11" : ""}`,
                children: hasContact ? "Ubah" : "Lengkapi",
              }}
            >
              <ContactForm contact={contact} />
            </EditPanel>
          </Row>
        </section>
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
        {(Object.keys(datedSections) as DatedKind[]).map((kind) => (
          <DatedSection
            key={kind}
            kind={kind}
            items={itemsOf(kind)}
            thisMonth={thisMonth}
          />
        ))}
        <Languages items={itemsOf("language")} />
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
          : "Data dirimu untuk CV dan urutan lowongan."}
      </p>
      {login ? (
        <Profile user={login.user} />
      ) : (
        <EmptyState
          icon={<IconUser size={30} aria-hidden />}
          title="Masuk untuk mengisi profil"
          text="Dengan profil, lowongan yang paling cocok muncul di atas dan CV-mu terisi otomatis."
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
