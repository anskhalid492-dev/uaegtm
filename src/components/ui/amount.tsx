import { formatCredits, formatMoney } from "@/lib/format";
import { cx } from "./cx";

/** Money from integer minor units ("AED 45.00"). One place for currency formatting. */
export function Amount({ minor, currency = "AED", className }: { minor: number; currency?: string; className?: string }) {
  return <span className={cx("tabular-nums", className)}>{formatMoney(minor, currency)}</span>;
}

/** Credits with grouping and the right plural ("1,240 credits"); `unit={false}` for the bare number. */
export function Credits({ value, unit = true, className }: { value: number; unit?: boolean; className?: string }) {
  return <span className={cx("tabular-nums", className)}>{formatCredits(value, unit)}</span>;
}
