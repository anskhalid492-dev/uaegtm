"use client";
// Website header (C-105, mega menu C-114, Resources C-116, one panel per item C-124). Platform, Industries,
// Professionals, Locations and Resources each open their own wide panel: an introduction, that section's
// columns and a banner. Pricing is a link. Opens on click, closes on Escape, outside click or picking a link; full
// keyboard support. Small screens get a drawer with expandable sections. Only real destinations are linked.
import { ArrowRight, ChevronDown, Menu as MenuIcon, Sparkles, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx, Logo } from "@/components/ui";

export type NavLink = { label: string; href: string; hint?: string };
export type NavItem = NavLink & { icon?: ReactNode; badge?: string };
export type MegaColumn = { key: string; title: string; items: NavItem[]; all?: NavLink; prefix?: string };
export type Mega = { intro: { kicker: string; title: string; line: string; cta: NavLink }; columns: MegaColumn[]; banner: { title: string; line: string; cta: NavLink; icon?: ReactNode } };

/** A top-bar item and the panel it opens; `paths` (exact) and `prefix` say which addresses are its section. */
export type Panel = { label: string; mega: Mega; paths?: string[]; prefix?: string };

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive";

export function SiteHeader({ panels, extra, signIn, cta, homeHref = "#top" }: { panels: Panel[]; extra: NavLink[]; signIn: string; cta: NavLink; homeHref?: string }) {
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
  const current = panels.find((t) => t.paths?.includes(path) || (!!t.prefix && (path === t.prefix || path.startsWith(`${t.prefix}/`))))?.label ?? null;
  const tab = panels.find((t) => t.label === open);

  return (
    <header className="sticky top-0 z-40 bg-cream/90 backdrop-blur-md">
      <div ref={bar} className="relative">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center gap-6 px-5 md:px-8">
          <a href={homeHref} aria-label="UAEGTM home" className="shrink-0"><Logo size={20} /></a>
          <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 rounded-full border border-black/10 bg-white px-1.5 py-1 shadow-[0_4px_14px_-8px_rgb(48_52_45/0.25)] lg:flex">
            {panels.map((t) => {
              const active = open === t.label || (!open && current === t.label);
              return (
                <button key={t.label} type="button" aria-expanded={open === t.label} aria-controls="site-mega" onClick={() => setOpen(open === t.label ? null : t.label)} className={cx("inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium transition-colors", focusRing, active ? "bg-olive text-cream" : "text-black/80 hover:bg-cream hover:text-black")}>
                  {t.label}
                  <ChevronDown size={14} aria-hidden className={cx("transition-transform", open === t.label && "rotate-180")} />
                </button>
              );
            })}
            {extra.map((l) => (
              <a key={l.label} href={l.href} className={cx("rounded-full px-3.5 py-2 text-sm font-medium text-black/80 hover:bg-cream hover:text-black", focusRing)}>{l.label}</a>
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

        {tab && <MegaPanel key={tab.label} mega={tab.mega} onPick={() => setOpen(null)} />}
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
            {panels.map((t) => ({ label: t.label, items: t.mega.columns.flatMap((c) => c.items), all: t.mega.intro.cta })).map((s) => (
              <details key={s.label} className="group border-b border-black/10">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
                  {s.label}
                  <ChevronDown size={18} aria-hidden className="text-cream-muted transition-transform group-open:rotate-180" />
                </summary>
                <ul className="pb-4">
                  {s.items.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} onClick={() => setDrawer(false)} className="block py-2 text-sm text-black/80 hover:text-black">{l.label}</a>
                    </li>
                  ))}
                  {s.all && <li><a href={s.all.href} onClick={() => setDrawer(false)} className="mt-1 inline-flex items-center gap-1 py-2 text-sm font-semibold text-olive">{s.all.label}<ArrowRight size={14} aria-hidden /></a></li>}
                </ul>
              </details>
            ))}
            {extra.map((l) => <a key={l.label} href={l.href} onClick={() => setDrawer(false)} className="block border-b border-black/10 py-4 text-base font-semibold">{l.label}</a>)}
            <a href={panels[0].mega.banner.cta.href} onClick={() => setDrawer(false)} className="mt-5 flex items-center justify-between rounded-2xl bg-olive px-4 py-4 text-cream">
              <span><span className="block text-[15px] font-semibold">{panels[0].mega.banner.title}</span><span className="block text-xs text-cream/80">{panels[0].mega.banner.cta.label}</span></span>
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

/** A column with icons and hints gets more room than a plain list of names. */
const rich = (c: MegaColumn) => c.items.some((i) => i.icon || i.hint);
const width = (c: MegaColumn) => (rich(c) ? "minmax(0,1.25fr)" : "minmax(0,0.9fr)");

/** The wide panel: introduction, columns and a bottom banner. */
function MegaPanel({ mega, onPick }: { mega: Mega; onPick: () => void }) {
  return (
    <div id="site-mega" className="menu-in absolute inset-x-0 top-full px-4 pb-6 pt-2 md:px-6">
      <div className="mx-auto max-w-[1260px] overflow-hidden rounded-[28px] border border-black/10 bg-white shadow-[0_40px_90px_-40px_rgb(48_52_45/0.55)]">
        <div className="grid" style={{ gridTemplateColumns: ["minmax(0,0.95fr)", ...mega.columns.map(width)].join(" ") }}>
          <div className="flex flex-col bg-cream p-7">
            <p className="text-[12px] font-semibold text-olive">{mega.intro.kicker}</p>
            <p className="mt-2 text-[19px] font-bold leading-6 tracking-[-0.02em] text-black">{mega.intro.title}</p>
            <p className="mt-3 text-[13.5px] leading-6 text-cream-muted">{mega.intro.line}</p>
            <a href={mega.intro.cta.href} onClick={onPick} className="pill pill-olive mt-6 self-start text-sm">{mega.intro.cta.label}<ArrowRight size={15} aria-hidden /></a>
            <Skyline />
          </div>
          {mega.columns.map((c) => <Column key={c.key} col={c} onPick={onPick} />)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 bg-olive px-7 py-5 text-cream">
          <span className="flex items-center gap-3.5">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">{mega.banner.icon ?? <Sparkles size={18} />}</span>
            <span>
              <span className="block text-[15px] font-semibold">{mega.banner.title}</span>
              <span className="mt-0.5 block text-[13px] text-cream/80">{mega.banner.line}</span>
            </span>
          </span>
          <a href={mega.banner.cta.href} onClick={onPick} className="pill pill-sage text-sm">{mega.banner.cta.label}<ArrowRight size={15} aria-hidden /></a>
        </div>
      </div>
    </div>
  );
}

function Column({ col, onPick }: { col: MegaColumn; onPick: () => void }) {
  return (
    <div className={"border-l border-black/[0.07] px-4 py-7"}>
      {/* Title with its "View all" link on one line, so every column's list starts at the same height (C-119). */}
      <div className="flex items-center justify-between gap-2 px-2">
        <p className={"text-[12px] font-semibold text-cream-muted"}>{col.title}</p>
        {col.all && (
          <a href={col.all.href} onClick={onPick} aria-label={col.all.label} className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold text-olive hover:bg-cream focus-visible:bg-cream focus-visible:outline-none">
            View all<ArrowRight size={12} aria-hidden />
          </a>
        )}
      </div>
      {rich(col) ? (
        <ul className="mt-3 space-y-0.5">
          {col.items.map((l) => (
            <li key={l.label}>
                <a href={l.href} onClick={onPick} className="group flex items-start gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-cream focus-visible:bg-cream focus-visible:outline-none">
                  {(l.icon || l.badge) && <span aria-hidden className={cx("mt-0.5 flex h-8 shrink-0 items-center justify-center rounded-lg bg-cream text-olive transition-colors group-hover:bg-olive group-hover:text-cream", l.badge ? "w-11 text-[10.5px] font-bold tracking-wide" : "w-8")}>{l.icon ?? l.badge}</span>}
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold leading-5 text-black">{l.label}</span>
                    {l.hint && <span className="mt-0.5 block text-[12px] leading-5 text-cream-muted">{l.hint}</span>}
                  </span>
                </a>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-3">
          {col.items.map((l) => (
            <li key={l.label}>
              <a href={l.href} onClick={onPick} className={"group flex items-center gap-2.5 rounded-lg px-2 py-[6px] text-[14px] font-medium text-black transition-colors hover:bg-cream focus-visible:bg-cream focus-visible:outline-none"}>
                {l.badge && <span aria-hidden className={"w-9 shrink-0 rounded-md bg-cream py-0.5 text-center text-[10px] font-bold tracking-wide text-olive"}>{l.badge}</span>}
                <span className="min-w-0 flex-1 leading-5">{l.label}</span>
                <ArrowRight size={13} aria-hidden className="shrink-0 -translate-x-1 text-olive opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A quiet UAE skyline at the foot of the introduction column (decorative). */
function Skyline() {
  return (
    <svg aria-hidden viewBox="0 0 300 70" className="mt-auto w-full pt-8 text-olive/15" preserveAspectRatio="xMidYMax meet">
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
