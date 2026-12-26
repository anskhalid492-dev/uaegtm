// Section links for Admin → Marketing → SEO.
import Link from "next/link";
import { cx } from "@/components/ui";

const TABS = [["", "Overview"], ["pages", "Pages"], ["issues", "Issues"], ["search", "Search Console"], ["keywords", "Keywords"], ["links", "Internal links"], ["content", "Content"], ["schema", "Structured data"], ["sitemap", "Sitemap & robots"], ["redirects", "Redirects"], ["reports", "Reports"]] as const;
export type SeoTab = (typeof TABS)[number][0];
export function SeoTabs({ current }: { current: SeoTab }) {
  return (
    <nav aria-label="SEO sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map(([slug, label]) => (
        <Link key={slug} href={`/admin/seo${slug ? `/${slug}` : ""}`} aria-current={slug === current ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", slug === current ? "border-brand-green text-ink" : "border-transparent text-muted hover:text-ink")}>{label}</Link>
      ))}
    </nav>
  );
}
