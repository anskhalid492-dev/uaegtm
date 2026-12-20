// Workspace vocabulary shared by server and UI (C-41).

export const ROLES = ["owner", "admin", "member"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member" };

export const PRIMARY_USES = {
  sales: "Sales and lead generation",
  marketing: "Marketing and outreach",
  agency: "Agency client acquisition",
  recruitment: "Recruitment",
  research: "Market research",
  influencers: "Influencer discovery",
  other: "Other",
} as const;
export type PrimaryUse = keyof typeof PRIMARY_USES;

export const INDUSTRIES = [
  "Technology and software",
  "Real estate",
  "Construction and engineering",
  "Logistics and supply chain",
  "Hospitality and tourism",
  "Financial services",
  "Healthcare",
  "Retail and e-commerce",
  "Professional services",
  "Marketing and advertising",
  "Recruitment and HR",
  "Government and semi-government",
  "Energy, oil and gas",
  "Education",
  "Other",
] as const;

export const COMPANY_SIZES = ["1–10", "11–50", "51–200", "201–500", "501–1,000", "1,000+"] as const;

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  industry: string | null;
  company_size: string | null;
  primary_use: PrimaryUse | null;
  status: "active" | "suspended" | "deleted";
  status_reason: string | null;
  /** Restricted (core/0032): set while UAEGTM has paused reveals, exports, purchases and invitations. */
  restricted_at: string | null;
  created_by: string;
  created_at: string;
  /** 1 when a logo is stored (core/0025); the image itself is served by /api/app/images/logo/[id]. */
};

export type Actor = { userId: string; email: string; emailVerified: boolean };

export type Fail = { ok: false; status: 400 | 403 | 404 | 409 | 429; error: string };
export const fail = (status: Fail["status"], error: string): Fail => ({ ok: false, status, error });

/** Initials for the workspace avatar (no uploads yet). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "W";
}
