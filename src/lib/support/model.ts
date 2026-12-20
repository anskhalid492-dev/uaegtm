// Support requests: shared vocabulary for the server and the UI (no server imports).

export const SUPPORT_CATEGORIES = [
  { id: "question", label: "General question" },
  { id: "data", label: "Data or search results" },
  { id: "billing", label: "Credits or billing" },
  { id: "technical", label: "Something isn't working" },
  { id: "account", label: "Account or team" },
  { id: "privacy", label: "Privacy or data removal" },
  { id: "other", label: "Something else" },
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]["id"];

export const SUPPORT_STATUSES = ["open", "waiting_on_customer", "resolved"] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
/** Customer wording: "open" means it's with UAEGTM. */
export const CUSTOMER_STATUS_LABEL: Record<SupportStatus, string> = { open: "Open", waiting_on_customer: "Waiting on you", resolved: "Resolved" };
export const ADMIN_STATUS_LABEL: Record<SupportStatus, string> = { open: "Open", waiting_on_customer: "Waiting on customer", resolved: "Resolved" };

export const SUPPORT_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_LIMITS = {
  subjectMin: 3,
  subjectMax: 150,
  bodyMax: 10_000,
  filesPerMessage: 5,
  fileBytes: 10 * 1024 * 1024,
  /** New requests one person may open in 24 hours (spam guard). */
  newPerDay: 10,
  /** Messages in one request. */
  messagesPerTicket: 200,
} as const;

export const categoryLabel = (id: string) => SUPPORT_CATEGORIES.find((c) => c.id === id)?.label ?? id;
export const ticketRef = (n: number) => `#${n}`;
