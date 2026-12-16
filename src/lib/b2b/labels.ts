// Display labels for B2B codes. Plain module (no "use client"): shared by server pages and client
// components. Constants exported from a client module reach server components only as references,
// so they must never live there.
type Option = { id: string; label: string };

export const SENIORITY: Option[] = [
  ["owner", "Owner"], ["founder", "Founder"], ["c_suite", "C-suite"], ["partner", "Partner"], ["vp", "Vice president"], ["head", "Head"], ["director", "Director"], ["manager", "Manager"], ["senior", "Senior"], ["entry", "Entry level"], ["intern", "Intern"],
].map(([id, label]) => ({ id, label }));
export const FUNCTIONS: Option[] = [
  ["executive", "Executive"], ["sales", "Sales"], ["marketing", "Marketing"], ["business_development", "Business development"], ["finance", "Finance"], ["human_resources", "Human resources"], ["operations", "Operations"], ["information_technology", "IT"], ["engineering", "Engineering"], ["product", "Product"], ["design", "Design"], ["legal", "Legal"], ["customer_service", "Customer service"], ["procurement", "Procurement"], ["consulting", "Consulting"], ["education", "Education"], ["medical", "Medical"], ["administrative", "Administrative"], ["real_estate", "Real estate"], ["media", "Media"],
].map(([id, label]) => ({ id, label }));
export const SIZE_BANDS: Option[] = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001-10000", "10001+"].map((id) => ({ id, label: `${id} employees` }));

