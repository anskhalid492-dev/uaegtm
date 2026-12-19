// A short, readable description of a saved search's filters for the Saved lists page, built only from
// what was saved (no results or counts). Unknown keys are left out rather than guessed.
import type { SavedSearchProduct } from "./saved";

const NAMES: Record<string, string> = {
  q: "Keywords",
  title: "Job title",
  seniority: "Seniority",
  function: "Function",
  industry: "Industry",
  size: "Company size",
  emirate: "Emirate",
  country: "Country",
  category: "Category",
  domain: "Domain",
  employees: "Employees",
  revenue: "Revenue",
  founded: "Founded",
  has: "Has",
  company: "Company",
};
const ORDER = ["q", "title", "seniority", "function", "industry", "category", "size", "emirate", "country", "domain", "employees", "revenue", "founded", "has", "company"];

const humanize = (v: string) => {
  const t = v.replace(/_/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const range = (v: string, year: boolean) => {
  const [a, b] = v.split("-");
  const n = (x: string) => (year ? x : Number(x).toLocaleString("en-US"));
  if (a && b) return `${n(a)}–${n(b)}`;
  if (a) return year ? `${a} or later` : `${n(a)}+`;
  if (b) return year ? `${b} or earlier` : `up to ${n(b)}`;
  return "";
};

/**
 * "Keywords: fintech · Industry: Banking, Insurance · Emirate: Dubai · Employees: 100+".
 * `emirates` maps emirate codes to names (from the reference table); `max` caps the number of parts.
 */
export function summarizeSearch(product: SavedSearchProduct, params: string, emirates: Record<string, string> = {}, max = 4): string {
  const p = new URLSearchParams(params);
  const parts: string[] = [];
  const keys = [...new Set([...p.keys()].map((k) => k.replace(/_not$/, "")))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  for (const k of keys) {
    if (!(k in NAMES) || ORDER.indexOf(k) < 0) continue;
    if (k === "company") {
      parts.push("One company");
      continue;
    }
    const label = (v: string) => (k === "emirate" ? (emirates[v] ?? v) : k === "q" || k === "domain" ? v : humanize(v));
    const inc = (p.get(k) ?? "").split(",").filter(Boolean);
    const exc = (p.get(`${k}_not`) ?? "").split(",").filter(Boolean);
    if (["employees", "revenue", "founded"].includes(k)) {
      const r = range(p.get(k) ?? "", k === "founded");
      if (r) parts.push(`${NAMES[k]}: ${r}`);
      continue;
    }
    const vals = [...inc.map(label), ...exc.map((v) => `not ${label(v)}`)];
    if (!vals.length) continue;
    const shown = vals.length > 3 ? `${vals.slice(0, 3).join(", ")} +${vals.length - 3}` : vals.join(", ");
    parts.push(k === "q" ? `“${shown}”` : `${NAMES[k]}: ${shown}`);
  }
  if (parts.length === 0) return product === "local" ? "All local businesses" : `All ${product}`;
  return parts.length > max ? `${parts.slice(0, max).join(" · ")} · +${parts.length - max} more` : parts.join(" · ");
}
