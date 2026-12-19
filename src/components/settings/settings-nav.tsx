"use client";

// Settings side menu: personal settings, then the workspace's, its activity, and help. Only pages that
// work today are listed (the layout decides by role); the server checks every page and action again.
// Wide screens: a card beside the content. Narrow screens: one row of links that scrolls sideways.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx, Icon } from "@/components/ui";
import { SETTINGS_LINKS, type SettingsKey } from "./links";

export type SettingsGroup = { label: string; links: SettingsKey[] };

export function SettingsNav({ groups, supportEmail }: { groups: SettingsGroup[]; supportEmail?: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Settings" className="lg:sticky lg:top-4 lg:w-[248px] lg:shrink-0 lg:self-start">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:block lg:overflow-visible lg:rounded-2xl lg:border lg:border-line lg:bg-white lg:p-3 lg:shadow-[0_1px_3px_rgb(16_40_28/0.06)]">
        {groups.map((g, i) => (
          <div key={g.label} role="group" aria-label={g.label} className={cx("flex shrink-0 items-center gap-1 lg:block", i > 0 && "lg:mt-3 lg:border-t lg:border-line lg:pt-3")}>
            <p className="hidden px-2.5 pb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[#6b746f] lg:block">{g.label}</p>
            {g.links.map((k) => {
              const l = SETTINGS_LINKS[k];
              const href = k === "support" ? (supportEmail ? `mailto:${supportEmail}` : null) : l.href;
              if (!href) return null;
              const on = path === l.href;
              const cls = cx(
                "flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-[14px] font-medium transition-colors motion-reduce:transition-none max-lg:border",
                on ? "bg-[#e3f1e8] font-semibold text-[#0b4f2b] max-lg:border-mint-line" : "text-[#2b302e] hover:bg-mint max-lg:border-line",
              );
              const body = (
                <>
                  <Icon icon={l.icon} className={cx("h-[18px] w-[18px] shrink-0", on ? "text-forest" : "text-[#4a524e]")} />
                  {l.label}
                </>
              );
              return k === "support" ? (
                <a key={k} href={href} className={cls}>
                  {body}
                </a>
              ) : (
                <Link key={k} href={href} aria-current={on ? "page" : undefined} className={cls}>
                  {body}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}
