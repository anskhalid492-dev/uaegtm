// Import job lifecycle. The only way a job's status changes is through
// `canTransition`; the database enforces it with compare-and-set (repo.ts).
//
//   draft → uploaded → analyzing → mapping → validating → ready → processing → completed
//
//   validating → mapping       (fix the mapping after validation problems)
//   ready      → mapping       (change the mapping before importing)
//   failed     → ready         (retry; processing resumes from its checkpoint, 1B.4)
//   any non-final → failed | cancelled

export const IMPORT_STATUSES = [
  "draft",
  "uploaded",
  "analyzing",
  "mapping",
  "validating",
  "ready",
  "processing",
  "completed",
  "failed",
  "cancelled",
] as const;

export type ImportStatus = (typeof IMPORT_STATUSES)[number];

/** States a job never leaves (except failed → ready, an explicit retry). */
export const FINAL_STATUSES: readonly ImportStatus[] = ["completed", "failed", "cancelled"];

const FORWARD: Record<ImportStatus, readonly ImportStatus[]> = {
  draft: ["uploaded"],
  uploaded: ["analyzing"],
  analyzing: ["mapping"],
  mapping: ["validating"],
  validating: ["ready", "mapping"],
  ready: ["processing", "mapping"],
  processing: ["completed"],
  completed: [],
  failed: ["ready"],
  cancelled: [],
};

export const isFinal = (s: ImportStatus) => FINAL_STATUSES.includes(s);

export function isImportStatus(v: unknown): v is ImportStatus {
  return typeof v === "string" && (IMPORT_STATUSES as readonly string[]).includes(v);
}

export function canTransition(from: ImportStatus, to: ImportStatus): boolean {
  if (FORWARD[from].includes(to)) return true;
  return !isFinal(from) && (to === "failed" || to === "cancelled");
}

export const STATUS_LABELS: Record<ImportStatus, string> = {
  draft: "Draft",
  uploaded: "Uploaded",
  analyzing: "Analysing",
  mapping: "Mapping",
  validating: "Validating",
  ready: "Ready to import",
  processing: "Importing",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

export type StatusTone = "ok" | "warn" | "error" | "neutral";
export function statusTone(s: ImportStatus): StatusTone {
  if (s === "completed") return "ok";
  if (s === "failed") return "error";
  if (s === "cancelled") return "neutral";
  if (s === "processing" || s === "analyzing" || s === "validating") return "warn";
  return "neutral";
}
