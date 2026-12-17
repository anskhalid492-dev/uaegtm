import Link from "next/link";
import { cx } from "@/components/ui";

// Sub-navigation for Admin → Billing (W3.6). Read-only pages plus the existing actions.
const TABS = [
  ["", "Overview"],
  ["orders", "Orders"],
  ["payments", "Payments"],
  ["reviews", "Reviews"],
  ["events", "Payment events"],
] as const;

export type BillingTab = (typeof TABS)[number][0];

export function BillingTabs({ active }: { active: BillingTab }) {
  return (
    <nav aria-label="Billing" className="-mt-2 mb-5 flex flex-wrap gap-1 border-b border-line">
      {TABS.map(([slug, label]) => (
        <Link
          key={slug}
          href={`/admin/billing${slug ? `/${slug}` : ""}`}
          aria-current={active === slug ? "page" : undefined}
          className={cx("-mb-px border-b-2 px-3 py-2 text-sm", active === slug ? "border-brand-green font-medium text-ink" : "border-transparent text-muted hover:text-ink")}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
