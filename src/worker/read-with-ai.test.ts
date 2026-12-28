import { beforeEach, expect, test, vi } from "vitest";
import { readWithAi, startAiRound } from "./read-with-ai.ts";

vi.mock("../db/intake.ts", () => ({
  addAiUsage: async () => 1,
  aiCost: async () => 0,
}));

const answer = {
  isInternship: true,
  isIt: true,
  isPaid: true,
  asksFee: false,
  isOpenToIndonesia: true,
  companyName: null,
  city: null,
  workMode: "unknown",
  durationMinMonths: null,
  durationMaxMonths: null,
  payQuote: null,
  payPeriod: null,
  postedOn: null,
  closesAt: null,
  closesAtQuote: null,
  roleGroups: [],
  skills: [],
  sourceLanguage: "id",
  description: null,
};
const reply = (change = {}) =>
  Response.json({
    choices: [
      { message: { content: JSON.stringify({ ...answer, ...change }) } },
    ],
    usage: { prompt_tokens: 1, completion_tokens: 1 },
  });
const fetchAi = vi.fn<() => Promise<Response>>();
const read = (text = "Membuat web") =>
  readWithAi("Web Intern", text, true, new Date());

beforeEach(() => {
  vi.stubGlobal("fetch", fetchAi.mockReset());
  vi.stubEnv("AI_API_KEY", "uji");
  vi.stubEnv("AI_BASE_URL", "https://ai.example");
  vi.stubEnv("AI_MODEL", "uji");
  vi.stubEnv("AI_MONTHLY_LIMIT_USD", "3");
  vi.spyOn(console, "error").mockImplementation(() => {});
  startAiRound(false);
});

test("AI berhenti setelah tiga kegagalan, lalu dicoba lagi di putaran berikutnya", async () => {
  fetchAi.mockImplementation(async () => new Response("", { status: 503 }));
  for (let turn = 0; turn < 4; turn++) expect(await read()).toBeNull();
  expect(fetchAi).toHaveBeenCalledTimes(3);

  fetchAi.mockImplementation(async () => reply());
  expect(await read()).toBeNull();
  startAiRound(false);
  expect(await read()).not.toBeNull();
});

test("kolom biaya yang kosong tidak memicu panggilan kedua", async () => {
  fetchAi.mockImplementation(async () =>
    reply({ asksFee: null, skills: ["web"] }),
  );
  expect((await read())?.asksFee).toBeNull();
  expect(fetchAi).toHaveBeenCalledTimes(1);
});

test("keahlian yang tidak ada di daftar tetap disimpan, dan yang dikarang dibuang", async () => {
  const skills = [
    { name: "Manual testing", quote: "testing the game by hand" },
    { name: "Bahasa Jepang", quote: "fluent in Japanese" },
    { name: "Pelacakan bug", quote: "log every bug" },
    { name: "JS", quote: "basic JS" },
    { name: "JavaScript", quote: "basic JS" },
    { name: "Kubernetes", quote: "deploy to Kubernetes" },
    { name: "", quote: "basic JS" },
  ];
  fetchAi.mockImplementation(async () => reply({ skills }));
  const answer = await read(
    "You will be testing the game by hand and log every bug. Fluent in Japanese, basic JS.",
  );
  expect(answer?.fields.skills).toEqual([
    "Manual testing",
    "Bahasa Jepang",
    "Pelacakan bug",
    "JavaScript",
  ]);
  expect(fetchAi).toHaveBeenCalledTimes(1);
});

test("keahlian yang kosong dicoba sekali lagi, lalu diterima apa adanya", async () => {
  fetchAi.mockImplementationOnce(async () => reply());
  fetchAi.mockImplementationOnce(async () => reply({ skills: ["web"] }));
  expect((await read())?.fields.skills).toEqual(["web"]);

  fetchAi.mockReset().mockImplementation(async () => reply());
  expect((await read())?.fields.skills).toEqual([]);
  expect(fetchAi).toHaveBeenCalledTimes(2);

  fetchAi.mockReset();
  fetchAi.mockImplementationOnce(async () => reply());
  fetchAi.mockImplementationOnce(async () => new Response("", { status: 503 }));
  expect((await read())?.isInternship).toBe(true);
});
