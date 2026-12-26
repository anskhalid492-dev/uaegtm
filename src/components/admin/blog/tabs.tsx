// Section links for Admin → Content → Blog (separate pages, so links rather than tabs).
import Link from "next/link";
import { cx } from "@/components/ui";

const TABS = [["", "Overview"], ["articles", "Articles"], ["categories", "Topics"], ["tags", "Tags"], ["authors", "Authors"], ["media", "Media"], ["seo", "SEO"], ["settings", "Settings"]] as const;
export type BlogTab = (typeof TABS)[number][0];
export function BlogTabs({ current }: { current: BlogTab }) {
  return (
    <nav aria-label="Blog sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map(([slug, label]) => (
        <Link key={slug} href={`/admin/blog${slug ? `/${slug}` : ""}`} aria-current={slug === current ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", slug === current ? "border-brand-green text-ink" : "border-transparent text-muted hover:text-ink")}>{label}</Link>
      ))}
    </nav>
  );
}
