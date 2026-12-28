export const cleanLine = (text: string) =>
  text.replaceAll("\0", "").replace(/\s+/g, " ").trim();

export function parseWebAddress(text: string) {
  const address = cleanLine(text);
  const url = URL.parse(
    /^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `https://${address}`,
  );
  const isWeb =
    url &&
    ["http:", "https:"].includes(url.protocol) &&
    /\.[a-z][a-z0-9-]+$/i.test(url.hostname) &&
    !url.username &&
    !url.password;
  return isWeb ? url.href : null;
}

const jobBoards: Record<string, string> = {
  "linkedin.com": "LinkedIn",
  "lnkd.in": "LinkedIn",
  "glints.com": "Glints",
  "jobstreet.com": "JobStreet",
  "jobstreet.co.id": "JobStreet",
  "indeed.com": "Indeed",
};

export function jobBoardOf(url: string) {
  const { hostname } = new URL(url);
  const domain = Object.keys(jobBoards).find(
    (board) => hostname === board || hostname.endsWith(`.${board}`),
  );
  return domain ? jobBoards[domain] : null;
}

export const isOnLinkedIn = (url: string) => jobBoardOf(url) === "LinkedIn";

export function sourceNameOf(
  url: string,
  applyVia: "company" | "job_board",
  companyName: string,
) {
  if (applyVia === "company") return companyName;
  return jobBoardOf(url) ?? new URL(url).hostname.replace(/^www\./, "");
}

const MAX_AMOUNT = 2_000_000_000;

// undefined berarti tulisannya tidak terbaca, null berarti memang kosong
export function parseAmount(text: string) {
  const amount = text.trim();
  if (!amount) return null;
  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(amount)) return undefined;
  const value = Number(amount.replace(/[.,]/g, ""));
  return value > 0 && value <= MAX_AMOUNT ? value : undefined;
}

export function parseDuration(text: string) {
  if (!text.trim()) return { durationMinMonths: null, durationMaxMonths: null };
  const [, first, last = first] =
    text
      .trim()
      .match(/^(\d{1,2})(?:\s*(?:-|–|sampai)\s*(\d{1,2}))?(?:\s*bulan)?$/i) ??
    [];
  const [durationMinMonths, durationMaxMonths] = [Number(first), Number(last)];
  return durationMinMonths > 0 && durationMaxMonths >= durationMinMonths
    ? { durationMinMonths, durationMaxMonths }
    : undefined;
}

const countWords = (text: string, words: RegExp) =>
  text.match(words)?.length ?? 0;

export const guessLanguage = (text: string) =>
  countWords(text, /\b(the|and|with|you|your|for|to|of|a|in|or)\b/gi) >
  countWords(text, /\b(dan|yang|untuk|dengan|di|ke|kamu|atau|dari|bisa)\b/gi)
    ? "en"
    : "id";

export function parseId(text?: string | string[]) {
  const id = Number(text);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
}
