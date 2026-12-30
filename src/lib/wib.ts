const wibDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });

export const dateInWib = (date: Date) => wibDate.format(date);

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000;
