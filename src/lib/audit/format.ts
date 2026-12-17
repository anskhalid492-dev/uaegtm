// Turns a stored audit-log detail into one readable line for the admin table. Nested values are
// flattened ("providers.stripe.enabled: false → true") instead of showing "[object Object]".
// Display only: it never changes what is stored.

type Flat = Record<string, string>;

const MAX_LENGTH = 400;

function scalar(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

/** Flattens nested objects to dotted keys; arrays of scalars are joined, others kept as JSON. */
export function flatten(value: unknown, prefix = "", out: Flat = {}): Flat {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length && prefix) out[prefix] = "{}";
    for (const [k, v] of entries) flatten(v, prefix ? `${prefix}.${k}` : k, out);
    return out;
  }
  if (Array.isArray(value)) {
    out[prefix] = value.every((x) => x === null || ["string", "number", "boolean"].includes(typeof x)) ? value.map(scalar).join(", ") : JSON.stringify(value);
    return out;
  }
  out[prefix] = scalar(value);
  return out;
}

/** "from"/"to" settings snapshots become a list of the fields that changed. */
function describeChange(from: unknown, to: unknown): string {
  const a = flatten(from);
  const b = flatten(to);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  const changed = keys.filter((k) => a[k] !== b[k]).map((k) => `${k}: ${a[k] ?? "—"} → ${b[k] ?? "—"}`);
  return changed.length ? changed.join("; ") : "No change";
}

export function formatAuditDetail(detail: string | null | undefined): string {
  if (!detail) return "—";
  let d: unknown;
  try {
    d = JSON.parse(detail);
  } catch {
    return "—";
  }
  if (d === null || typeof d !== "object" || Array.isArray(d)) return scalar(d);
  const o = d as Record<string, unknown>;
  let text: string;
  if (Array.isArray(o.changed)) text = `Changed: ${o.changed.map(scalar).join(", ")}`;
  else if ("from" in o && "to" in o && (typeof o.from === "object" || typeof o.to === "object")) {
    const rest = Object.fromEntries(Object.entries(o).filter(([k]) => k !== "from" && k !== "to"));
    const extra = Object.entries(flatten(rest)).map(([k, v]) => `${k}: ${v}`);
    text = [describeChange(o.from, o.to), ...extra].join("; ");
  } else if (typeof o.from === "string" && typeof o.to === "string" && Object.keys(o).length === 2) text = `${o.from} → ${o.to}`;
  else
    text = Object.entries(flatten(o))
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 1)}…` : text;
}
