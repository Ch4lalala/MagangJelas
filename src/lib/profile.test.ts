import { expect, test } from "vitest";
import { contactText, periodText } from "./profile";

test.each([
  ["2023-09-01", null, "sejak Sep 2023"],
  ["2026-02-01", "2026-06-01", "Feb sampai Jun 2026"],
  ["2025-12-01", "2026-01-01", "Des 2025 sampai Jan 2026"],
  ["2025-08-01", "2025-08-01", "Agu 2025"],
])("waktu %s sampai %s ditulis singkat", (start, end, text) => {
  expect(periodText(start, end)).toBe(text);
});

const empty = {
  name: "Budi",
  email: "budi@email.com",
  city: "",
  phone: "",
  linkedin: "",
  github: "",
  portfolio: "",
};

test("kontak menyebut yang terisi dan yang belum", () => {
  expect(contactText(empty)).toBe(
    "Kota, LinkedIn, GitHub, dan nomor HP belum diisi.",
  );
  const contact = {
    ...empty,
    city: "Jakarta Barat",
    linkedin: "https://linkedin.com/in/budi",
    github: "https://github.com/budi",
  };
  expect(contactText(contact)).toBe(
    "Jakarta Barat, LinkedIn, GitHub. Nomor HP belum diisi.",
  );
  expect(
    contactText({
      ...contact,
      phone: "0812 3456 7890",
      portfolio: "https://budi.com",
    }),
  ).toBe("Jakarta Barat, LinkedIn, GitHub, 0812 3456 7890, portofolio");
});
