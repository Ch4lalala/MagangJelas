const wibDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });

export const dateInWib = (date: Date) => wibDate.format(date);

export const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000;
