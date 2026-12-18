"use client";

// Settings side menu (founder brief, 2026-12-18): personal settings first, then the workspace's.
// Only pages that work today are listed; the server checks every page and action again.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

export type SettingsLink = { href: string; label: string };
export type SettingsGroup = { label: string; links: SettingsLink[] };

export function SettingsNav({ groups }: { groups: SettingsGroup[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Settings" className="lg:sticky lg:top-4 lg:w-56 lg:shrink-0">
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 lg:mx-0 lg:block lg:space-y-5 lg:overflow-visible lg:px-0">
        {groups.map((g) => (
          <div key={g.label} role="group" aria-label={g.label} className="flex shrink-0 items-center gap-1 lg:block">
            <p className="hidden px-3 pb-1 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6b746f] lg:block">{g.label}</p>
            {g.links.map((l) => {
              const on = path === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={on ? "page" : undefined}
                  className={cx("block shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-[14px] font-medium", on ? "bg-brand-green-tint font-semibold text-[#0b5d2e]" : "text-[#2b302e] hover:bg-surface")}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}
