// Plain values shared by the server and the browser (onboarding, settings).
import { SENIORITY } from "@/lib/b2b/labels";

/** Contact levels are the seniority levels People search filters on. */
export const CONTACT_LEVELS = SENIORITY;

/** What the person does at their company (asked in onboarding step 2; personal, not a workspace role). */
export const COMPANY_ROLES = [
  "Founder or owner",
  "Executive leadership",
  "Sales",
  "Business development",
  "Marketing",
  "Agency or consultant",
  "Recruitment",
  "Operations",
  "Other",
] as const;
export type CompanyRole = (typeof COMPANY_ROLES)[number];
