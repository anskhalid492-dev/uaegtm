import type { Count } from "@/lib/search/types";

/** How a count is shown: exact numbers as they are, "1,000+" for at-least counts, "about 12,000" for estimates. */
export function countLabel(c: Count): string {
  if (c.kind === "exact") return c.value.toLocaleString("en-US");
  if (c.kind === "at_least") return `${c.value.toLocaleString("en-US")}+`;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(c.value, 1))) - 1);
  return `about ${(Math.round(c.value / mag) * mag).toLocaleString("en-US")}`;
}
