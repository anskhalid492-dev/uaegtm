// Messages sent through the uaegtm-jobs queue. Add a new variant per job type.
// Never put full personal records in a message: send IDs only (CLAUDE.md section 3).
export type JobMessage =
  | { type: "health.ping"; sentAt: string }
  | { type: "enrich.company"; companyId: string }
  | { type: "verify.email"; personId: string }
  // Billing (Phase 4.1): our stored webhook event id only, never provider payloads.
  | { type: "billing.event"; eventRowId: string }
  // Google Sheets export delivery (C-91): our delivery id only, never rows or tokens.
  | { type: "sheets.deliver"; deliveryId: string }
  // SEO audit (C-142): our run id only; each message renders the next chunk of pages.
  | { type: "seo.audit"; runId: string }
  // Press kit ZIP (C-144): our package id only.
  | { type: "press.package"; packageId: string };
