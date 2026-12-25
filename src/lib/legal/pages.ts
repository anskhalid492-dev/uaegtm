/**
 * The legal and trust pages (C-138): one registry for routes, footer groups, related links and the forms.
 * Headline, intro, SEO title and meta live in the content inventory (same key). Bodies are Markdown in
 * content/*.ts, rendered by the Help Center's renderer (React elements only), with live values filled in.
 */
import { CANSPAM } from "./content/canspam";
import { CCPA } from "./content/ccpa";
import { GDPR } from "./content/gdpr";
import { PRIVACY } from "./content/privacy";
import { REFUNDS } from "./content/refunds";
import { REMOVAL } from "./content/removal";
import { TERMS } from "./content/terms";

export type LegalKey = "privacy-policy" | "data-removal" | "terms" | "refunds" | "gdpr" | "ccpa" | "can-spam" | "contact";
export type LegalGroup = "company" | "legal" | "privacy";

export type LegalPage = {
  key: LegalKey;
  label: string;
  path: string;
  group: LegalGroup;
  /** Markdown body (absent for Contact, which is its own layout). */
  body?: string;
  /** Pages linked under "Related" (the brief's cross-links). */
  related: LegalKey[];
  /** The request form shown inside the first section. */
  form?: "removal";
};

export const LEGAL_PAGES: LegalPage[] = [
  { key: "privacy-policy", label: "Privacy Policy", path: "/privacy-policy", group: "legal", body: PRIVACY, related: ["data-removal", "gdpr", "ccpa", "terms"] },
  { key: "terms", label: "Terms of Service", path: "/terms", group: "legal", body: TERMS, related: ["privacy-policy", "refunds", "can-spam"] },
  { key: "refunds", label: "Refund Policy", path: "/refunds", group: "legal", body: REFUNDS, related: ["terms", "contact"] },
  { key: "data-removal", label: "Data Removal", path: "/data-removal", group: "privacy", body: REMOVAL, related: ["privacy-policy", "gdpr", "ccpa", "contact"], form: "removal" },
  { key: "gdpr", label: "GDPR", path: "/legal/gdpr", group: "privacy", body: GDPR, related: ["privacy-policy", "data-removal", "ccpa"] },
  { key: "ccpa", label: "CCPA", path: "/legal/ccpa", group: "privacy", body: CCPA, related: ["privacy-policy", "data-removal", "gdpr"] },
  { key: "can-spam", label: "CAN-SPAM", path: "/legal/can-spam", group: "privacy", body: CANSPAM, related: ["terms", "contact", "data-removal"] },
  { key: "contact", label: "Contact", path: "/contact", group: "company", related: ["data-removal", "privacy-policy", "refunds"] },
];

export const legalPage = (key: LegalKey) => LEGAL_PAGES.find((p) => p.key === key)!;
export const legalByPath = (path: string) => LEGAL_PAGES.find((p) => p.path === path);
export const LEGAL_GROUPS: { group: LegalGroup; title: string }[] = [
  { group: "legal", title: "Legal" },
  { group: "privacy", title: "Privacy & Data Rights" },
];

/** What people can contact us about (Contact form). */
export const ENQUIRIES = [
  { id: "general", label: "General enquiry", line: "Questions about UAEGTM and what it covers." },
  { id: "sales", label: "Sales and product", line: "Which data fits your market, credits and packages." },
  { id: "support", label: "Technical support", line: "Something in the app isn't working as expected." },
  { id: "billing", label: "Billing and payments", line: "Payments, receipts, refunds and credit balances." },
  { id: "privacy", label: "Privacy and data removal", line: "Your information in UAEGTM, or a privacy request." },
  { id: "partnerships", label: "Partnerships and integrations", line: "Data partnerships, agencies and integrations." },
] as const;

/** What a removal request can be about (Data Removal form). */
export const REQUEST_TYPES = [
  { id: "remove_person", label: "Remove my personal information" },
  { id: "remove_contact", label: "Remove my professional contact details" },
  { id: "correct_business", label: "Correct a business record" },
  { id: "delete_account", label: "Delete my UAEGTM account" },
  { id: "delete_workspace", label: "Delete a workspace's information" },
  { id: "marketing_opt_out", label: "Stop marketing emails" },
  { id: "revoke_app", label: "Disconnect an application" },
  { id: "access", label: "Get a copy of my information" },
  { id: "other", label: "Something else" },
] as const;
