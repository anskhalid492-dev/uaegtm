import type { Count } from "@/lib/search/types";

/** How a count is shown: exact numbers as they are, "1,000+" for at-least counts, "about 12,000" for estimates. */
export function countLabel(c: Count): string {
  if (c.kind === "exact") return c.value.toLocaleString("en-US");
  if (c.kind === "at_least") return `${c.value.toLocaleString("en-US")}+`;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(c.value, 1))) - 1);
  return `about ${(Math.round(c.value / mag) * mag).toLocaleString("en-US")}`;
}

/** The rows on this page and, when known, of how many: "1–25 of 1,234", "26–50 of about 12,000". */
export function rangeLabel(start: number, shown: number, total: Count | null, stoppedEarly = false): string {
  if (!shown) return "";
  const range = `${start.toLocaleString("en-US")}–${(start + shown - 1).toLocaleString("en-US")}`;
  return `${range}${total ? ` of ${countLabel(total)}` : ""}${stoppedEarly ? " (this page stopped early to stay fast)" : ""}`;
}

/** The pager's words: "Showing 1–10 of 342 · Page 1 of 35" (the page count only when the total is exact). */
export function pageSummary(range: string, page: number, pages: number | null): string {
  if (!range) return "";
  return `Showing ${range}${pages ? ` · Page ${page.toLocaleString("en-US")} of ${pages.toLocaleString("en-US")}` : ""}`;
}
