// Lead statuses and display helpers shared by the server and the browser (no database code here).
export const STATUSES = ["new", "contacted", "replied", "meeting", "won", "lost"] as const;
export type LeadStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<LeadStatus, string> = { new: "New", contacted: "Contacted", replied: "Replied", meeting: "Meeting", won: "Won", lost: "Lost" };
/** Tint and text per status; every pair passes WCAG AA for small text. */
export const STATUS_TONES: Record<LeadStatus, { bg: string; fg: string; dot: string }> = {
  new: { bg: "#eef1ef", fg: "#3c4340", dot: "#8a938f" },
  contacted: { bg: "#e8effa", fg: "#1f4f8f", dot: "#3b74c4" },
  replied: { bg: "#f0eafb", fg: "#5b3a9c", dot: "#7c5cc4" },
  meeting: { bg: "#fdf1dc", fg: "#8a4b00", dot: "#d08a1e" },
  won: { bg: "#e3f1e8", fg: "#0b5d2e", dot: "#0b6b3a" },
  lost: { bg: "#fbe9ee", fg: "#9b2449", dot: "#c2416a" },
};
export const isStatus = (v: unknown): v is LeadStatus => typeof v === "string" && (STATUSES as readonly string[]).includes(v);

/** Overdue: a follow-up before today on a lead still in progress. */
export const isOverdue = (followUpOn: string | null, status: LeadStatus, today: string) => !!followUpOn && followUpOn < today && status !== "won" && status !== "lost";
