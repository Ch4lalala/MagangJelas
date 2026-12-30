import { mkdir, writeFile } from "node:fs/promises";
import { Resend } from "resend";

export async function sendEmail(email: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  const { RESEND_API_KEY, EMAIL_FROM } = process.env;

  if (!RESEND_API_KEY) {
    const file = `.emails/${Date.now()}`;
    await mkdir(".emails", { recursive: true });
    await writeFile(
      `${file}.txt`,
      `${email.to}\n${email.subject}\n\n${email.text}\n`,
    );
    if (email.html) await writeFile(`${file}.html`, email.html);
    console.info(`RESEND_API_KEY kosong, email ditulis ke ${file}.txt`);
    return;
  }

  const { error } = await new Resend(RESEND_API_KEY).emails.send({
    ...email,
    from: EMAIL_FROM ?? "",
  });
  if (error) throw new Error("Resend menolak email", { cause: error });
}
