import { useState } from "react";
import type { jobs } from "@/db/schema";
import { TextField } from "./fields";

export function ApplyFields({
  via,
  title,
  job,
  errors,
}: {
  via: string;
  title: string;
  job?: Pick<
    typeof jobs.$inferSelect,
    "applyVia" | "applyUrl" | "applyEmail" | "applySubject"
  >;
  errors?: Record<string, string>;
}) {
  const [subject, setSubject] = useState(job?.applySubject);

  return (
    <>
      <div hidden={via !== "form"} className="flex flex-col gap-2">
        <TextField
          label="Tautan formulir"
          name="applyUrl"
          inputMode="url"
          maxLength={2000}
          placeholder="Contoh: forms.gle/abc123"
          defaultValue={job?.applyVia === "form" ? job.applyUrl : ""}
          error={errors?.applyUrl}
        />
        <p className="text-ink-muted text-small">
          Tombol “Lamar sekarang” membuka formulir ini.
        </p>
      </div>
      <div hidden={via !== "email"} className="flex flex-col gap-2">
        <div className="flex flex-col gap-4 sm:flex-row">
          <TextField
            label="Kepada"
            name="applyEmail"
            inputMode="email"
            maxLength={254}
            placeholder="Contoh: hrd@perusahaan.com"
            defaultValue={job?.applyEmail ?? ""}
            error={errors?.applyEmail}
          />
          <TextField
            label="Subjek"
            name="applySubject"
            maxLength={300}
            value={subject ?? `Lamaran ${title} - [Nama kamu]`}
            onChange={(event) => setSubject(event.target.value)}
            error={errors?.applySubject}
          />
        </div>
        <p className="text-ink-muted text-small">
          Tulis subjek sesuai permintaan perusahaan. [Nama kamu] diganti sendiri
          oleh pelamar.
        </p>
      </div>
    </>
  );
}
