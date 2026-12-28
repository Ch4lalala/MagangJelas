import { beforeEach, expect, test, vi } from "vitest";
import { readWithAi, startAiRound } from "./read-with-ai.ts";

vi.mock("../db/intake.ts", () => ({
  addAiUsage: async () => 1,
  aiCostThisMonth: async () => 0,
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
const read = () => readWithAi("Web Intern", "Membuat web", true, new Date());

beforeEach(() => {
  vi.stubGlobal("fetch", fetchAi.mockReset());
  vi.stubEnv("AI_API_KEY", "uji");
  vi.stubEnv("AI_BASE_URL", "https://ai.example");
  vi.stubEnv("AI_MODEL", "uji");
  vi.stubEnv("AI_MONTHLY_LIMIT_USD", "3");
  vi.spyOn(console, "error").mockImplementation(() => {});
  startAiRound();
});

test("AI berhenti setelah tiga kegagalan, lalu dicoba lagi di putaran berikutnya", async () => {
  fetchAi.mockImplementation(async () => new Response("", { status: 503 }));
  for (let turn = 0; turn < 4; turn++) expect(await read()).toBeNull();
  expect(fetchAi).toHaveBeenCalledTimes(3);

  fetchAi.mockImplementation(async () => reply());
  expect(await read()).toBeNull();
  startAiRound();
  expect(await read()).not.toBeNull();
});

test("kolom biaya yang kosong tidak memicu panggilan kedua", async () => {
  fetchAi.mockImplementation(async () => reply({ asksFee: null }));
  expect((await read())?.asksFee).toBeNull();
  expect(fetchAi).toHaveBeenCalledTimes(1);
});
