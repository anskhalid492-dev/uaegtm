// Turns one CSV row into a staged record using the job's column mapping.
//
// - Mapped columns are normalised by field type (normalize.ts).
// - An optional value that can't be cleaned is left out and reported as a warning;
//   the row itself is still imported.
// - A row is rejected only when it has no usable identity (see recordKey).
// - "Keep as extra field" columns are stored as-is under their original header.

import type { Product } from "../data-sources/model";
import { findField, type CatalogField } from "./catalog";
import type { FileMapping } from "./mapping";
import * as N from "./normalize";

export type Warning = { field: string; header: string; problem: N.Problem; value: string };
export type RejectCode = "missing_identity" | "missing_name";

export type Transformed =
  | {
      ok: true;
      key: string;
      fields: Record<string, unknown>;
      extra: Record<string, string> | null;
      warnings: Warning[];
      /** Normalised contact values, for the suppression check. */
      contacts: { email?: string; phone?: string; linkedin?: string };
      /** Values for the profiling distributions (emirate, category…). */
      dims: Record<string, string>;
    }
  | { ok: false; code: RejectCode; message: string; warnings: Warning[] };

export const REJECT_MESSAGES: Record<RejectCode, string> = {
  missing_identity: "Can't identify this record.",
  missing_name: "The business name is missing.",
};

const EMIRATE_FIELDS = new Set(["company.emirate", "business.emirate"]);
const EMIRATE_NAMES: Record<string, string> = {
  "AE-AZ": "Abu Dhabi",
  "AE-DU": "Dubai",
  "AE-SH": "Sharjah",
  "AE-AJ": "Ajman",
  "AE-UQ": "Umm Al Quwain",
  "AE-RK": "Ras Al Khaimah",
  "AE-FU": "Fujairah",
};
export const emirateName = (code: string) => EMIRATE_NAMES[code] ?? code;

/** Distribution dimensions shown in the profiling report, per product. */
export const DIMENSIONS: Record<Product, Array<{ dim: string; field: string; label: string }>> = {
  b2b: [
    { dim: "emirate", field: "company.emirate", label: "Emirate" },
    { dim: "industry", field: "company.industry", label: "Industry" },
    { dim: "company_country", field: "company.country", label: "Company country" },
    { dim: "city", field: "person.city", label: "City" },
  ],
  local: [
    { dim: "emirate", field: "business.emirate", label: "Emirate" },
    { dim: "category", field: "business.category", label: "Category" },
    { dim: "city", field: "business.city", label: "City" },
    { dim: "area", field: "business.area", label: "Area" },
  ],
  creator: [],
};

function cleanValue(field: CatalogField, raw: string, o: TransformOptions = {}): N.Clean<unknown> {
  if (EMIRATE_FIELDS.has(field.key)) return N.emirate(raw);
  switch (field.kind) {
    case "email":
      return N.contactEmail(raw, { allowReserved: o.synthetic });
    case "phone":
      return N.phone(raw);
    case "url":
      if (field.key.endsWith("linkedin_url")) return N.linkedin(raw);
      if (field.key.endsWith(".website")) return N.website(raw);
      return N.url(raw);
    case "number":
      return N.number(raw);
    case "integer":
      return N.integer(raw);
    case "boolean":
      return N.boolean(raw);
    case "list":
      return N.list(raw);
    case "date":
      return N.date(raw);
    case "coordinate":
      return N.coordinate(raw, field.key.endsWith("latitude") ? "lat" : "lng");
    default:
      return N.text(raw);
  }
}

function recordKey(product: Product, f: Record<string, unknown>): string | RejectCode {
  const s = (k: string) => (typeof f[k] === "string" && f[k] !== "" ? (f[k] as string) : undefined);
  if (product === "b2b") {
    // LinkedIn profile first: a work email can be recycled to a new employee, and keying by it
    // would overwrite a different person (C-54).
    if (s("person.linkedin_url")) return `linkedin:${s("person.linkedin_url")}`;
    if (s("person.email")) return `email:${s("person.email")}`;
    const name = s("person.full_name") ?? [s("person.first_name"), s("person.last_name")].filter(Boolean).join(" ");
    const company = s("company.domain") ?? (s("company.name") ? N.companyMatchKey(s("company.name")!) : undefined);
    if (name && company) return `name:${N.nameMatchKey(name)}|${company}`;
    return "missing_identity";
  }
  const name = s("business.name");
  if (!name) return "missing_name";
  const nk = N.nameMatchKey(name);
  if (s("business.place_id")) return `place:${s("business.place_id")}`;
  const cid = s("business.cid");
  if (cid && /^\d+$/.test(cid)) return `cid:${cid}`;
  if (s("business.phone")) return `phone:${s("business.phone")}|${nk}`;
  if (s("business.domain")) return `web:${s("business.domain")}|${nk}`;
  if (s("business.address")) return `addr:${nk}|${N.nameMatchKey(s("business.address")!)}`;
  return "missing_identity";
}

const IDENTITY_HELP: Record<Product, string> = {
  b2b: "It needs an email, a LinkedIn profile, or a person's name together with a company.",
  local: "Besides the name it needs a Google place ID, phone, website or address.",
  creator: "",
};

/** synthetic: keep reserved test-domain emails (synthetic sources use them on purpose). */
export type TransformOptions = { synthetic?: boolean };

export function transformRow(product: Product, mapping: FileMapping, row: string[], o: TransformOptions = {}): Transformed | null {
  if (row.every((v) => v.trim() === "")) return null; // empty row: counted, not imported
  const fields: Record<string, unknown> = {};
  const extra: Record<string, string> = {};
  const warnings: Warning[] = [];

  for (const col of mapping.columns) {
    const raw = row[col.index] ?? "";
    if (raw.trim() === "" || col.action === "ignore") continue;
    // "-" or "N/A" in a text field means no value: it must not become a company called "-".
    if (col.action !== "extra" && N.isPlaceholder(raw) && findField(product, col.target)?.kind === "text") continue;
    if (col.action === "extra") {
      extra[col.header || `Column ${col.index + 1}`] = N.cleanText(raw).slice(0, N.MAX_TEXT);
      continue;
    }
    const field = findField(product, col.target);
    if (!field) continue;
    const v = cleanValue(field, raw, o);
    if (!v.ok) {
      warnings.push({ field: field.key, header: col.header, problem: v.problem, value: raw.slice(0, 200) });
      continue;
    }
    if (field.key.endsWith(".website")) {
      const w = v.value as { url: string; domain: string };
      fields[field.key] = w.url;
      const domainKey = field.key.replace(/\.website$/, ".domain");
      if (fields[domainKey] === undefined) fields[domainKey] = w.domain;
    } else if (field.key.endsWith(".domain")) {
      const d = N.website(String(v.value));
      if (d.ok) fields[field.key] = d.value.domain;
      else warnings.push({ field: field.key, header: col.header, problem: "invalid_url", value: raw.slice(0, 200) });
    } else {
      fields[field.key] = v.value;
    }
  }

  // Matching helpers stored alongside the values (never shown as source data).
  if (typeof fields["company.name"] === "string") fields["company.name_match"] = N.companyMatchKey(fields["company.name"] as string);
  if (typeof fields["business.name"] === "string") fields["business.name_match"] = N.nameMatchKey(fields["business.name"] as string);

  const key = recordKey(product, fields);
  if (key === "missing_identity" || key === "missing_name")
    return { ok: false, code: key, message: `${REJECT_MESSAGES[key]} ${key === "missing_identity" ? IDENTITY_HELP[product] : ""}`.trim(), warnings };

  const dims: Record<string, string> = {};
  for (const d of DIMENSIONS[product]) {
    const v = fields[d.field];
    if (typeof v === "string" && v) dims[d.dim] = d.field.endsWith("emirate") ? emirateName(v) : v.slice(0, 120);
  }
  const contacts = {
    email: (fields["person.email"] ?? fields["business.email"]) as string | undefined,
    phone: (fields["person.phone"] ?? fields["business.phone"]) as string | undefined,
    linkedin: fields["person.linkedin_url"] as string | undefined,
  };
  return { ok: true, key, fields, extra: Object.keys(extra).length ? extra : null, warnings, contacts, dims };
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Stable hash of a record's content, to tell "updated" from "unchanged" on re-import. */
export function contentHash(fields: Record<string, unknown>, extra: Record<string, string> | null): Promise<string> {
  const sorted = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  return sha256Hex(JSON.stringify([sorted(fields), extra ? sorted(extra) : null]));
}
