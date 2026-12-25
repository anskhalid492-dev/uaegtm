// Section links for Admin → Help Center (separate pages, so links rather than tabs).
import Link from "next/link";
import { cx } from "@/components/ui";

const TABS = [["", "Articles"], ["categories", "Categories"], ["feedback", "Feedback"], ["settings", "Settings"]] as const;
export function HelpTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Help Center sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map(([slug, label]) => (
        <Link key={slug} href={`/admin/help${slug ? `/${slug}` : ""}`} aria-current={slug === current ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", slug === current ? "border-brand-green text-ink" : "border-transparent text-muted hover:text-ink")}>{label}</Link>
      ))}
    </nav>
  );
}
