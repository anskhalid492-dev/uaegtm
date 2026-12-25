// Formatting for email values (C-140): dates in the UAE time zone, money from minor units. Values come from
// the database rows of the event; templates never calculate anything themselves.
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });
export const money = (minor: number, currency: string) => `${currency.toUpperCase()} ${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
