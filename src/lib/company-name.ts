const companyKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\b(pt|cv|tbk|persero|group|indonesia|inc|ltd|pte)\b/g, "")
    .replace(/[^\p{L}\d]/gu, "") || name.toLowerCase();

export const isSameCompany = (one: string, other: string) =>
  companyKey(one) === companyKey(other);

const commonNameWords =
  /^(pt|cv|tbk|persero|group|indonesia|inc|ltd|pte|the|dan|and|toko|digital|tech|teknologi|technology|technologies|studio|media|solusi|solution|solutions|karya|global|nusantara|jaya|company|agency)$/;

const nameWords = (name: string) =>
  name
    .toLowerCase()
    .split(/[^\p{L}\d]+/u)
    .filter((word) => word.length > 1 && !commonNameWords.test(word));

export const hasSimilarName = (one: string, other: string) =>
  isSameCompany(one, other) ||
  nameWords(one).some((word) => nameWords(other).includes(word));
