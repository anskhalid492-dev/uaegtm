import Link from "next/link";
import { cx } from "@/components/ui";

// Sub-navigation for Admin → Credit management (C-43).
const TABS = [
  ["", "Balances"],
  ["transactions", "Transactions"],
  ["pricing", "Prices"],
  ["packs", "Credit packs"],
  ["reserved", "Reserved"],
  ["failures", "Failures"],
  ["reconciliation", "Reconciliation"],
  ["promotions", "Promotions"],
  ["trials", "Trials"],
  ["rules", "Allocation rules"],
] as const;

export function CreditTabs({ active }: { active: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Credit management" className="-mt-2 mb-5 flex flex-wrap gap-1 border-b border-line">
      {TABS.map(([slug, label]) => (
        <Link
          key={slug}
          href={`/admin/credits${slug ? `/${slug}` : ""}`}
          aria-current={active === slug ? "page" : undefined}
          className={cx("-mb-px border-b-2 px-3 py-2 text-sm", active === slug ? "border-brand-green font-medium text-ink" : "border-transparent text-muted hover:text-ink")}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
