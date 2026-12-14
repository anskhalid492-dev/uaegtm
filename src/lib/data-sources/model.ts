// Data source: one database/file family we import, with how it was collected and
// whether its records may be published. Validation runs at the API boundary.

export const PRODUCTS = ["b2b", "local", "creator"] as const;
export const USAGE_PERMISSIONS = ["pending", "approved", "restricted"] as const;
export const REFRESH_CADENCES = ["one_off", "monthly", "quarterly", "yearly", "ad_hoc"] as const;
export const SOURCE_STATUSES = ["active", "archived"] as const;

export type Product = (typeof PRODUCTS)[number];
export type UsagePermission = (typeof USAGE_PERMISSIONS)[number];
export type RefreshCadence = (typeof REFRESH_CADENCES)[number];
export type SourceStatus = (typeof SOURCE_STATUSES)[number];

export const PRODUCT_LABELS: Record<Product, string> = {
  b2b: "B2B Intelligence",
  local: "Local Business Intelligence",
  creator: "Creator Intelligence",
};
export const USAGE_LABELS: Record<UsagePermission, string> = {
  pending: "Pending review",
  approved: "Approved",
  restricted: "Restricted",
};
export const CADENCE_LABELS: Record<RefreshCadence, string> = {
  one_off: "One-off",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  ad_hoc: "As needed",
};

/** C-49: real data or fictional test data. Fixed at creation. Until L3 is reviewed only synthetic
 * sources may be normalised (contact values stored in the identity database). */
export const DATA_KINDS = ["real", "synthetic"] as const;
export type DataKind = (typeof DATA_KINDS)[number];

export type DataSource = {
  id: string;
  dataKind: DataKind;
  name: string;
  product: Product;
  description: string | null;
  owner: string;
  collectionMethod: string;
  collectedOn: string | null;
  usagePermission: UsagePermission;
  usageNotes: string | null;
  publishAllowed: boolean;
  refreshCadence: RefreshCadence;
  status: SourceStatus;
  version: number;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
};

/** Editable fields. Product and data kind are fixed after creation. */
export type SourceInput = {
  /** Defaults to "real" (the safe choice). */
  dataKind?: DataKind;
  name: string;
  product: Product;
  description: string | null;
  owner: string;
  collectionMethod: string;
  collectedOn: string | null;
  usagePermission: UsagePermission;
  usageNotes: string | null;
  publishAllowed: boolean;
  refreshCadence: RefreshCadence;
  status: SourceStatus;
};

export type FieldErrors = Partial<Record<keyof SourceInput | "form", string>>;
export type Validated<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

function text(v: unknown, max: number): string | null | undefined {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  if (t.length > max) return undefined;
  return t === "" ? null : t;
}

function isRealDate(v: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v <= today && v >= "1990-01-01";
}

/** Validates a full create/update payload from the admin form. */
export function validateSourceInput(raw: unknown, today = new Date().toISOString().slice(0, 10)): Validated<SourceInput> {
  const errors: FieldErrors = {};
  if (!raw || typeof raw !== "object") return { ok: false, errors: { form: "Invalid request." } };
  const r = raw as Record<string, unknown>;

  const name = text(r.name, 120);
  if (!name) errors.name = "Enter a name (up to 120 characters).";

  if (!oneOf(PRODUCTS, r.product)) errors.product = "Choose a product.";

  const description = text(r.description, 2000);
  if (description === undefined) errors.description = "Keep the description under 2,000 characters.";

  const owner = text(r.owner, 120);
  if (!owner) errors.owner = "Enter who owns this source (up to 120 characters).";

  const collectionMethod = text(r.collectionMethod, 2000);
  if (!collectionMethod) errors.collectionMethod = "Describe how the data was collected (up to 2,000 characters).";

  let collectedOn: string | null = null;
  const c = text(r.collectedOn, 10);
  if (c === undefined || (c !== null && !isRealDate(c, today))) errors.collectedOn = "Use a real date, not in the future (YYYY-MM-DD).";
  else collectedOn = c;

  if (!oneOf(USAGE_PERMISSIONS, r.usagePermission)) errors.usagePermission = "Choose a usage permission.";

  const usageNotes = text(r.usageNotes, 2000);
  if (usageNotes === undefined) errors.usageNotes = "Keep the notes under 2,000 characters.";

  if (typeof r.publishAllowed !== "boolean") errors.publishAllowed = "Invalid value.";
  else if (r.publishAllowed && r.usagePermission !== "approved")
    errors.publishAllowed = "Publishing can only be switched on when usage is approved.";

  if (!oneOf(REFRESH_CADENCES, r.refreshCadence)) errors.refreshCadence = "Choose a refresh cadence.";
  if (!oneOf(SOURCE_STATUSES, r.status)) errors.status = "Choose a status.";
  if (r.dataKind !== undefined && !oneOf(DATA_KINDS, r.dataKind)) errors.dataKind = "Choose real or synthetic data.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name: name!,
      dataKind: (r.dataKind as DataKind | undefined) ?? "real",
      product: r.product as Product,
      description: description ?? null,
      owner: owner!,
      collectionMethod: collectionMethod!,
      collectedOn,
      usagePermission: r.usagePermission as UsagePermission,
      usageNotes: usageNotes ?? null,
      publishAllowed: r.publishAllowed as boolean,
      refreshCadence: r.refreshCadence as RefreshCadence,
      status: r.status as SourceStatus,
    },
  };
}

/** Field names that differ between the stored source and the new input. */
export function changedFields(before: DataSource, after: SourceInput): Array<keyof SourceInput> {
  return (Object.keys(after) as Array<keyof SourceInput>).filter((k) => before[k] !== after[k]);
}
