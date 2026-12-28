import type { roleGroup, workMode } from "@/db/schema";

export const sorts = ["terbaru", "bayaran", "tutup"] as const;

export const choices = {
  posisi: [
    "software_engineer",
    "mobile",
    "game",
    "ai_ml",
    "data",
    "devops_cloud",
    "cyber_security",
    "ui_ux",
    "qa",
    "it_support",
    "product",
  ] satisfies (typeof roleGroup.enumValues)[number][],
  mode: [
    "wfo",
    "hybrid",
    "wfh_id",
    "wfh_global",
  ] satisfies (typeof workMode.enumValues)[number][],
  tayang: ["1", "7", "30"],
  bayaran: ["4-ke-atas", "2-4", "di-bawah-2", "tanpa-angka"],
  lama: ["sampai-3", "4-6", "lebih-6"],
  loker: ["sembunyi"],
};

const groups = [
  "posisi",
  "mode",
  "kota",
  "tayang",
  "bayaran",
  "lama",
  "loker",
] as const;
export type FilterGroup = (typeof groups)[number];

export type JobQuery = Record<FilterGroup, string[]> & {
  cari: string;
  urut: (typeof sorts)[number];
  halaman: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

const MAX_TEXT = 100;
// Alamat bisa ditulis siapa saja, dan setiap kota atau kata menambah kerja database
const MAX_CITIES = 20;
export const MAX_SEARCH_WORDS = 10;
// PostgreSQL menolak huruf NUL di dalam teks
const cleanText = (text: string) =>
  text.replaceAll("\0", "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);

export function parseJobQuery(params: SearchParams): JobQuery {
  const all = (key: string) => [params[key] ?? []].flat();
  const chosen = (group: keyof typeof choices) =>
    choices[group].filter((choice) => all(group).includes(choice));
  const page = Number(params.halaman);

  return {
    cari: cleanText(all("cari")[0] ?? ""),
    posisi: chosen("posisi"),
    mode: chosen("mode"),
    kota: [...new Set(all("kota").map(cleanText).filter(Boolean))].slice(
      0,
      MAX_CITIES,
    ),
    tayang: chosen("tayang").slice(0, 1),
    bayaran: chosen("bayaran"),
    lama: chosen("lama"),
    loker: chosen("loker"),
    urut: sorts.find((sort) => sort === params.urut) ?? "terbaru",
    halaman: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export const jobQueryParams = ({ cari, urut, halaman, ...rest }: JobQuery) => ({
  ...(cari && { cari }),
  ...Object.fromEntries(groups.map((group) => [group, rest[group]])),
  ...(urut !== "terbaru" && { urut }),
  ...(halaman > 1 && { halaman }),
});

export function jobListHref(query: JobQuery) {
  const params = new URLSearchParams(
    Object.entries(jobQueryParams(query)).flatMap(([name, value]) =>
      [value].flat().map((item) => [name, String(item)]),
    ),
  );
  return params.size > 0 ? `/?${params}` : "/";
}

export const isFiltered = (query: JobQuery) =>
  query.cari !== "" || groups.some((group) => query[group].length > 0);

export const resetAll = ({ urut }: JobQuery) => parseJobQuery({ urut });

export const reset = (query: JobQuery, group: FilterGroup): JobQuery => ({
  ...query,
  [group]: [],
  halaman: 1,
});

export function toggle(
  query: JobQuery,
  group: FilterGroup,
  value: string,
): JobQuery {
  const isChosen = query[group].includes(value);
  return {
    ...query,
    [group]: isChosen
      ? query[group].filter((other) => other !== value)
      : [...query[group], value],
    halaman: 1,
  };
}
