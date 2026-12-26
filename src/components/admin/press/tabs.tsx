// Section links for Admin → Marketing → Press & Media Kit.
import Link from "next/link";
import { cx } from "@/components/ui";

const TABS = [["", "Overview"], ["assets", "Brand assets"], ["screenshots", "Screenshots"], ["videos", "Videos"], ["company", "Company information"], ["cases", "Results"], ["packages", "Press kit ZIP"]] as const;
export type PressTab = (typeof TABS)[number][0];
export function PressTabs({ current }: { current: PressTab }) {
  return (
    <nav aria-label="Press & Media Kit sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map(([slug, label]) => (
        <Link key={slug} href={`/admin/press${slug ? `/${slug}` : ""}`} aria-current={slug === current ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", slug === current ? "border-brand-green text-ink" : "border-transparent text-muted hover:text-ink")}>{label}</Link>
      ))}
    </nav>
  );
}
