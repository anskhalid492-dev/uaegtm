"use client";

import { ArrowRight, ChevronDown, Menu as MenuIcon, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cx, Logo } from "@/components/ui";

export type NavLink = { label: string; href: string; hint?: string };
export type NavGroup = { label: string; links: NavLink[]; all?: NavLink };

/** Sticky header of the public site: compact menus on desktop, a drawer on small screens. */
export function SiteHeader({ groups, extra, signIn, cta, homeHref = "#top" }: { groups: NavGroup[]; extra: NavLink[]; signIn: string; cta: NavLink; homeHref?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const bar = useRef<HTMLDivElement>(null);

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

  return (
    <header className="sticky top-0 z-40 bg-cream/90 backdrop-blur-md">
      <div ref={bar} className="mx-auto flex h-[72px] max-w-[1240px] items-center gap-6 px-5 md:px-8">
        <a href={homeHref} aria-label="UAEGTM home" className="shrink-0">
          <Logo size={20} />
        </a>
        <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 rounded-full border border-black/10 bg-white px-2 py-1 shadow-[0_4px_14px_-8px_rgb(48_52_45/0.25)] lg:flex">
          {groups.map((g) => (
            <Dropdown key={g.label} group={g} open={open === g.label} onToggle={() => setOpen(open === g.label ? null : g.label)} onPick={() => setOpen(null)} />
          ))}
          {extra.map((l) => (
            <a key={l.label} href={l.href} className="rounded-full px-3.5 py-2 text-sm font-medium text-black/80 hover:bg-cream hover:text-black">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <a href={signIn} className="pill pill-light h-10 text-sm">
            Log in
          </a>
          <a href={cta.href} className="pill pill-olive h-10 text-sm">
            {cta.label}
          </a>
        </div>
        <button type="button" className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-black lg:hidden" aria-label="Open menu" aria-expanded={drawer} aria-controls="site-drawer" onClick={() => setDrawer(true)}>
          <MenuIcon size={20} aria-hidden />
        </button>
      </div>
      {drawer && (
        <div id="site-drawer" role="dialog" aria-modal="true" aria-label="Menu" className="site fixed inset-0 z-50 flex flex-col overflow-y-auto bg-cream lg:hidden">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
            <Logo size={20} />
            <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded hover:bg-surface" aria-label="Close menu" onClick={() => setDrawer(false)} autoFocus>
              <X size={20} aria-hidden />
            </button>
          </div>
          <nav aria-label="Main" className="flex-1 px-5 py-4">
            {groups.map((g) => (
              <details key={g.label} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-base font-medium">
                  {g.label}
                  <ChevronDown size={18} aria-hidden className="text-subtle transition-transform group-open:rotate-180" />
                </summary>
                <ul className="pb-4">
                  {[...g.links, ...(g.all ? [g.all] : [])].map((l) => (
                    <li key={l.label}>
                      <a href={l.href} onClick={() => setDrawer(false)} className="block py-2 text-sm text-muted hover:text-ink">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            {extra.map((l) => (
              <a key={l.label} href={l.href} onClick={() => setDrawer(false)} className="block border-b border-line py-4 text-base font-medium">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="grid gap-2 border-t border-line p-5">
            <a href={cta.href} className="pill pill-olive pill-lg">
              {cta.label}
              <ArrowRight size={16} aria-hidden />
            </a>
            <a href={signIn} className="pill pill-light pill-lg">
              Log in
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

function Dropdown({ group, open, onToggle, onPick }: { group: NavGroup; open: boolean; onToggle: () => void; onPick: () => void }) {
  const id = useId();
  const wide = group.links.length > 5;
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className={cx("inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium hover:bg-cream hover:text-black", open ? "bg-cream text-black" : "text-black/80")}>
        {group.label}
        <ChevronDown size={14} aria-hidden className={cx("transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div id={id} className={cx("absolute left-1/2 top-full mt-3 -translate-x-1/2 rounded-2xl border border-black/10 bg-white p-2 shadow-overlay", wide ? "w-[440px]" : "w-[320px]")}>
          <ul className={cx("grid", wide ? "grid-cols-2" : "grid-cols-1")}>
            {group.links.map((l) => (
              <li key={l.label}>
                <a href={l.href} onClick={onPick} className="block rounded-xl px-3 py-2 hover:bg-cream">
                  <span className="block text-sm font-medium text-ink">{l.label}</span>
                  {l.hint && <span className="mt-0.5 block text-xs leading-5 text-muted">{l.hint}</span>}
                </a>
              </li>
            ))}
          </ul>
          {group.all && (
            <a href={group.all.href} onClick={onPick} className="mt-1 block border-t border-black/10 px-3 pb-1 pt-3 text-sm font-semibold text-olive hover:text-olive-dark">
              {group.all.label}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
