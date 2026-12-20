// Sort orders the search API accepts (C-71). Plain module: shared by the server and, later, the UI.
// - "always": name order, served by the existing (column, sort_key, doc) indexes in either direction.
// - "bounded": sorted on the server among the matching rows, only when the exact count is at most
//   BOUNDED_SORT_MAX; otherwise the API answers `sort_unavailable` (never a sorted sample).
// Unknown values sort after known ones in either direction; ties break on name, then id.
export const BOUNDED_SORT_MAX = 5_000;

export type SortDef = { id: string; label: string; kind: "always" | "bounded"; column?: string; numeric?: boolean; desc?: boolean };

export const SORTS: Record<"people" | "companies" | "local", SortDef[]> = {
  people: [
    { id: "name_asc", label: "Name A–Z", kind: "always" },
    { id: "name_desc", label: "Name Z–A", kind: "always" },
    { id: "title", label: "Job title A–Z", kind: "bounded", column: "title" },
    { id: "company", label: "Company A–Z", kind: "bounded", column: "company_name" },
    { id: "seniority", label: "Seniority", kind: "bounded", column: "seniority" },
    { id: "location", label: "Location", kind: "bounded", column: "emirate" },
    { id: "employees_desc", label: "Company size, largest first", kind: "bounded", column: "company_employees", numeric: true, desc: true },
    { id: "employees_asc", label: "Company size, smallest first", kind: "bounded", column: "company_employees", numeric: true },
  ],
  companies: [
    { id: "name_asc", label: "Name A–Z", kind: "always" },
    { id: "name_desc", label: "Name Z–A", kind: "always" },
    { id: "employees_desc", label: "Employees, most first", kind: "bounded", column: "employees", numeric: true, desc: true },
    { id: "employees_asc", label: "Employees, fewest first", kind: "bounded", column: "employees", numeric: true },
    { id: "founded_desc", label: "Founded, newest first", kind: "bounded", column: "founded_year", numeric: true, desc: true },
    { id: "founded_asc", label: "Founded, oldest first", kind: "bounded", column: "founded_year", numeric: true },
    { id: "industry", label: "Industry A–Z", kind: "bounded", column: "industry" },
    { id: "headquarters", label: "Headquarters", kind: "bounded", column: "hq_emirate" },
    { id: "people_desc", label: "Most people on file", kind: "bounded", column: "people", numeric: true, desc: true },
  ],
  // "relevance" ranks by how well the business name matches the keywords; without keywords it is name order.
  local: [
    { id: "name_asc", label: "Name A–Z", kind: "always" },
    { id: "relevance", label: "Best match", kind: "bounded" },
    { id: "rating_desc", label: "Highest rated", kind: "bounded", column: "rating", numeric: true, desc: true },
    { id: "reviews_desc", label: "Most reviews", kind: "bounded", column: "reviews", numeric: true, desc: true },
  ],
};

export function sortDef(product: keyof typeof SORTS, id: string | undefined): SortDef | null {
  if (id === undefined) return SORTS[product][0];
  return SORTS[product].find((s) => s.id === id) ?? null;
}
