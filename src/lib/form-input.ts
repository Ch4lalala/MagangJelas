import { z } from "zod";
import type { FormState } from "@/app/admin/use-admin-form";
import { cleanLine } from "./job-input";

export const line = (max: number) =>
  z
    .string()
    .transform(cleanLine)
    .pipe(z.string().max(max, `Paling panjang ${max} huruf.`));
export const requiredLine = (max: number, message: string) =>
  line(max).pipe(z.string().min(1, message));
export const paragraph = (max: number) =>
  z
    .string()
    .transform((text) =>
      text.replaceAll("\0", "").replaceAll("\r\n", "\n").trim(),
    )
    .pipe(z.string().max(max, `Paling panjang ${max} huruf.`));
export const id = z.coerce.number().int().positive().max(2_147_483_647);
export const points = z.array(line(500)).max(50, "Paling banyak 50 poin.");
export const isTicked = z.literal("on").optional().transform(Boolean);

export const asFields = (error: z.ZodError): FormState => ({
  message: "Ada isian yang perlu diperbaiki.",
  fields: Object.fromEntries(
    error.issues
      .toReversed()
      .map((issue) => [String(issue.path[0]), issue.message]),
  ),
});
