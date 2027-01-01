import { cookies } from "next/headers";

const EMAIL_COOKIE = "login_email";
const QUERY_COOKIE = "login_query";

const write = async (name: string, value: string, maxAge: number) =>
  (await cookies()).set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  });
const read = async (name: string) => (await cookies()).get(name)?.value;

export const writeTypedEmail = (email: string) =>
  write(EMAIL_COOKIE, email, 60 * 60);
export const readTypedEmail = () => read(EMAIL_COOKIE);

export const writeGoogleQuery = (query: string) =>
  write(QUERY_COOKIE, query, 10 * 60);
export const readGoogleQuery = () => read(QUERY_COOKIE);
