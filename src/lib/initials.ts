export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word) && word !== "PT")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
