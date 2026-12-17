// Display helpers. Stored times are UTC; admins see UAE time (Asia/Dubai, UTC+4, no DST).

const dubai = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dubai",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "12 Dec 2026, 17:40 UAE" */
export function formatUaeTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : `${dubai.format(d)} UAE`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

export const formatCount = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("en-US"));

const money = new Map<string, Intl.NumberFormat>();
/** Money from integer minor units: formatMoney(4500) → "AED 45.00". Currency code first, as in the UAE. */
export function formatMoney(minor: number, currency = "AED"): string {
  const code = currency.toUpperCase();
  let f = money.get(code);
  if (!f) {
    f = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    money.set(code, f);
  }
  return `${code} ${f.format(minor / 100)}`;
}

/** formatCredits(1240) → "1,240 credits"; formatCredits(1) → "1 credit"; unit=false → "1,240". */
export function formatCredits(n: number, unit = true): string {
  const v = n.toLocaleString("en-US");
  return unit ? `${v} ${Math.abs(n) === 1 ? "credit" : "credits"}` : v;
}
