"use client";
// Website header (C-105, mega menu C-114). Platform, Industries, Professionals and Locations open one wide
// panel with five columns (introduction, databases, industries, professionals, locations) and a Habibi
// banner; the clicked item's column is highlighted. Resources is a small menu, Pricing a link. Opens on click,
// closes on Escape, outside click or picking a link; full keyboard support. Small screens get a drawer with
// expandable sections. Every link comes from the site map, so only built pages are linked.
import { ArrowRight, ChevronDown, Menu as MenuIcon, Sparkles, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx, Logo } from "@/components/ui";

export type NavLink = { label: string; href: string; hint?: string };
export type NavItem = NavLink & { icon?: ReactNode; soon?: boolean };
export type MegaColumn = { key: string; title: string; items: NavItem[]; all?: NavLink; prefix?: string };
export type Mega = { intro: { title: string; line: string; cta: NavLink }; columns: MegaColumn[]; banner: { title: string; line: string; cta: NavLink } };

const MEGA_TABS = [
  { label: "Platform", column: "databases" },
  { label: "Industries", column: "industries" },
  { label: "Professionals", column: "professionals" },
  { label: "Locations", column: "locations" },
] as const;

export function SiteHeader({ mega, resources, extra, signIn, cta, homeHref = "#top" }: { mega: Mega; resources: NavLink[]; extra: NavLink[]; signIn: string; cta: NavLink; homeHref?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const path = usePathname() ?? "/";

  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !bar.current?.contains(e.target as Node)) {
        setOpen(null);
        if (e instanceof KeyboardEvent) setDrawer(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
  }, [drawer]);

  // The section the visitor is in, for the highlighted top item.
  const current = mega.columns.find((c) => c.prefix && path.startsWith(c.prefix))?.key ?? (mega.columns[0].items.some((i) => i.href === path) ? "databases" : null);
  const megaOpen = MEGA_TABS.find((t) => t.label === open);
  const toggle = (label: string) => setOpen(open === label ? null : label);

  return (
    <header className="sticky top-0 z-40 bg-cream/90 backdrop-blur-md">
      <div ref={bar} className="relative">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center gap-6 px-5 md:px-8">
          <a href={homeHref} aria-label="UAEGTM home" className="shrink-0"><Logo size={20} /></a>
          <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 rounded-full border border-black/10 bg-white px-2 py-1 shadow-[0_4px_14px_-8px_rgb(48_52_45/0.25)] lg:flex">
            {MEGA_TABS.map((t) => {
              const active = open === t.label || (!open && current === t.column);
              return (
                <button key={t.label} type="button" aria-expanded={open === t.label} aria-controls="site-mega" onClick={() => toggle(t.label)} className={cx("inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive", active ? "bg-olive text-cream" : "text-black/80 hover:bg-cream hover:text-black")}>
                  {t.label}
                  <ChevronDown size={14} aria-hidden className={cx("transition-transform", open === t.label && "rotate-180")} />
                </button>
              );
            })}
            <div className="relative">
              <button type="button" aria-expanded={open === "Resources"} aria-controls="site-resources" onClick={() => toggle("Resources")} className={cx("inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive", open === "Resources" ? "bg-olive text-cream" : "text-black/80 hover:bg-cream hover:text-black")}>
                Resources<ChevronDown size={14} aria-hidden className={cx("transition-transform", open === "Resources" && "rotate-180")} />
              </button>
              {open === "Resources" && (
                <div id="site-resources" className="menu-in absolute left-1/2 top-full mt-3 w-[300px] -translate-x-1/2 rounded-2xl border border-black/10 bg-white p-2 shadow-[0_30px_60px_-30px_rgb(48_52_45/0.45)]">
                  <ul>
                    {resources.map((l) => (
                      <li key={l.label}>
                        <a href={l.href} onClick={() => setOpen(null)} className="block rounded-xl px-3 py-2.5 hover:bg-cream focus-visible:bg-cream focus-visible:outline-none">
                          <span className="block text-sm font-semibold text-black">{l.label}</span>
                          {l.hint && <span className="mt-0.5 block text-xs leading-5 text-cream-muted">{l.hint}</span>}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {extra.map((l) => (
              <a key={l.label} href={l.href} className="rounded-full px-3.5 py-2 text-sm font-medium text-black/80 hover:bg-cream hover:text-black">{l.label}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <a href={signIn} className="pill pill-light h-10 text-sm">Log in</a>
            <a href={cta.href} className="pill pill-olive h-10 text-sm">{cta.label}</a>
          </div>
          <button type="button" className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-black lg:hidden" aria-label="Open menu" aria-expanded={drawer} aria-controls="site-drawer" onClick={() => setDrawer(true)}>
            <MenuIcon size={20} aria-hidden />
          </button>
        </div>

        {megaOpen && <MegaPanel mega={mega} highlight={megaOpen.column} onPick={() => setOpen(null)} />}
      </div>

      {drawer && (
        <div id="site-drawer" role="dialog" aria-modal="true" aria-label="Menu" className="site fixed inset-0 z-50 flex flex-col overflow-y-auto bg-cream lg:hidden">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-black/10 px-5">
            <Logo size={20} />
            <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white" aria-label="Close menu" onClick={() => setDrawer(false)} autoFocus>
              <X size={20} aria-hidden />
            </button>
          </div>
          <nav aria-label="Main" className="flex-1 px-5 py-4">
            {mega.columns.map((c, i) => (
              <details key={c.key} className="group border-b border-black/10">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
                  {MEGA_TABS[i]?.label ?? c.title}
                  <ChevronDown size={18} aria-hidden className="text-cream-muted transition-transform group-open:rotate-180" />
                </summary>
                <ul className="pb-4">
                  {c.items.map((l) => (
                    <li key={l.label}>
                      {l.soon ? (
                        <span className="flex items-center gap-2 py-2 text-sm text-cream-muted">{l.label}<span className="rounded-full border border-black/15 px-2 py-0.5 text-[10.5px] font-semibold">Coming soon</span></span>
                      ) : (
                        <a href={l.href} onClick={() => setDrawer(false)} className="block py-2 text-sm text-black/80 hover:text-black">{l.label}</a>
                      )}
                    </li>
                  ))}
                  {c.all && <li><a href={c.all.href} onClick={() => setDrawer(false)} className="mt-1 inline-flex items-center gap-1 py-2 text-sm font-semibold text-olive">{c.all.label}<ArrowRight size={14} aria-hidden /></a></li>}
                </ul>
              </details>
            ))}
            <details className="group border-b border-black/10">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
                Resources<ChevronDown size={18} aria-hidden className="text-cream-muted transition-transform group-open:rotate-180" />
              </summary>
              <ul className="pb-4">{resources.map((l) => <li key={l.label}><a href={l.href} onClick={() => setDrawer(false)} className="block py-2 text-sm text-black/80 hover:text-black">{l.label}</a></li>)}</ul>
            </details>
            {extra.map((l) => <a key={l.label} href={l.href} onClick={() => setDrawer(false)} className="block border-b border-black/10 py-4 text-base font-semibold">{l.label}</a>)}
            <a href={mega.banner.cta.href} onClick={() => setDrawer(false)} className="mt-5 flex items-center justify-between rounded-2xl bg-olive px-4 py-4 text-cream">
              <span><span className="block text-[15px] font-semibold">{mega.banner.title}</span><span className="block text-xs text-cream/80">{mega.banner.cta.label}</span></span>
              <Sparkles size={18} aria-hidden className="text-sage" />
            </a>
          </nav>
          <div className="grid gap-2 border-t border-black/10 p-5">
            <a href={cta.href} className="pill pill-olive pill-lg">{cta.label}<ArrowRight size={16} aria-hidden /></a>
            <a href={signIn} className="pill pill-light pill-lg">Log in</a>
          </div>
        </div>
      )}
    </header>
  );
}

/** The wide panel: five columns and the Habibi banner. */
function MegaPanel({ mega, highlight, onPick }: { mega: Mega; highlight: string; onPick: () => void }) {
  const [databases, ...lists] = mega.columns;
  return (
    <div id="site-mega" className="menu-in absolute inset-x-0 top-full px-3 pb-6 md:px-6">
      <div className="mx-auto max-w-[1240px] overflow-hidden rounded-[28px] border border-black/10 bg-white shadow-[0_40px_90px_-40px_rgb(48_52_45/0.55)]">
        <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1.35fr)_repeat(3,minmax(0,0.85fr))]">
          {/* 1. Introduction */}
          <div className="relative flex flex-col overflow-hidden bg-cream p-6">
            <p className="text-[12px] font-semibold text-olive">Explore the platform</p>
            <p className="mt-2 text-[19px] font-bold leading-6 tracking-[-0.02em] text-black">{mega.intro.title}</p>
            <p className="mt-2.5 text-[13.5px] leading-6 text-cream-muted">{mega.intro.line}</p>
            <a href={mega.intro.cta.href} onClick={onPick} className="pill pill-olive mt-5 self-start text-sm">{mega.intro.cta.label}<ArrowRight size={15} aria-hidden /></a>
            <Skyline />
          </div>
          {/* 2. Databases */}
          <Column col={databases} highlight={highlight} onPick={onPick} wide />
          {/* 3–5. Industries, professionals, locations */}
          {lists.map((c) => <Column key={c.key} col={c} highlight={highlight} onPick={onPick} />)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 bg-olive px-6 py-4 text-cream">
          <span className="flex items-center gap-3">
            <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-sage text-olive"><Sparkles size={17} /></span>
            <span>
              <span className="block text-[15px] font-semibold">{mega.banner.title}</span>
              <span className="block text-[13px] text-cream/80">{mega.banner.line}</span>
            </span>
          </span>
          <a href={mega.banner.cta.href} onClick={onPick} className="pill pill-sage text-sm">{mega.banner.cta.label}<ArrowRight size={15} aria-hidden /></a>
        </div>
      </div>
    </div>
  );
}

function Column({ col, highlight, onPick, wide }: { col: MegaColumn; highlight: string; onPick: () => void; wide?: boolean }) {
  const on = col.key === highlight;
  return (
    <div className={cx("flex flex-col border-l border-black/[0.07] p-6 transition-colors", on && "bg-sage-faint")}>
      <p className={cx("text-[12px] font-semibold", on ? "text-olive" : "text-cream-muted")}>{col.title}</p>
      <ul className={cx("mt-3 flex-1", wide ? "space-y-1" : "space-y-0.5")}>
        {col.items.map((l) => (
          <li key={l.label}>
            {l.soon ? (
              <span className="flex items-start gap-3 rounded-xl px-2 py-2">
                {l.icon && <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-cream text-olive">{l.icon}</span>}
                <span>
                  <span className="flex items-center gap-2 text-[14px] font-semibold text-black">{l.label}<span className="shrink-0 whitespace-nowrap rounded-full border border-black/15 px-1.5 py-px text-[10px] font-semibold text-cream-muted">Coming soon</span></span>
                  {l.hint && <span className="block text-[12px] leading-5 text-cream-muted">{l.hint}</span>}
                </span>
              </span>
            ) : (
              <a href={l.href} onClick={onPick} className={cx("group flex items-start gap-3 rounded-xl px-2 transition-colors hover:bg-cream focus-visible:bg-cream focus-visible:outline-none", wide ? "py-2" : "py-1.5")}>
                {l.icon && <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-cream text-olive transition-colors group-hover:bg-olive group-hover:text-cream">{l.icon}</span>}
                <span>
                  <span className="block text-[14px] font-semibold text-black">{l.label}</span>
                  {l.hint && <span className="block text-[12px] leading-5 text-cream-muted">{l.hint}</span>}
                </span>
              </a>
            )}
          </li>
        ))}
      </ul>
      {col.all && (
        <a href={col.all.href} onClick={onPick} className="mt-3 inline-flex items-center gap-1 whitespace-nowrap px-2 text-[13px] font-semibold text-olive hover:text-olive-dark">
          {col.all.label}<ArrowRight size={14} aria-hidden />
        </a>
      )}
    </div>
  );
}

/** A quiet UAE skyline along the bottom of the introduction column (decorative). */
function Skyline() {
  return (
    <svg aria-hidden viewBox="0 0 300 70" className="mt-6 w-full text-olive/15" preserveAspectRatio="xMidYMax meet">
      <g fill="currentColor">
        <rect x="8" y="40" width="22" height="30" /><rect x="34" y="28" width="16" height="42" /><rect x="54" y="46" width="26" height="24" />
        <path d="M100 70 V30 L106 4 L112 30 V70 Z" />
        <rect x="120" y="36" width="18" height="34" /><path d="M146 70 V34 Q160 12 174 34 V70 Z" /><rect x="180" y="44" width="24" height="26" />
        <rect x="210" y="22" width="14" height="48" /><rect x="228" y="22" width="14" height="48" /><rect x="222" y="30" width="8" height="5" />
        <rect x="248" y="38" width="20" height="32" /><rect x="272" y="48" width="22" height="22" />
      </g>
    </svg>
  );
}
