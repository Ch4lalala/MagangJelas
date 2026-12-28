import { cookies } from "next/headers";

export const EMAIL_COOKIE = "login_email";

export const readTypedEmail = async () =>
  (await cookies()).get(EMAIL_COOKIE)?.value;
