"use client";

import { ArrowRight, ChevronDown, Menu as MenuIcon, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cx, Logo } from "@/components/ui";

export type NavLink = { label: string; href: string; hint?: string };
export type NavGroup = { label: string; links: NavLink[]; all?: NavLink };

/** Sticky header of the public site: compact menus on desktop, a drawer on small screens. */
export function SiteHeader({ groups, extra, signIn, cta }: { groups: NavGroup[]; extra: NavLink[]; signIn: string; cta: NavLink }) {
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
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-ivory/95 backdrop-blur-sm">
      <div ref={bar} className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-5 md:px-8">
        <a href="#top" aria-label="UAEGTM home" className="shrink-0">
          <Logo size={20} />
        </a>
        <nav aria-label="Main" className="hidden flex-1 items-center gap-1 lg:flex">
          {groups.map((g) => (
            <Dropdown key={g.label} group={g} open={open === g.label} onToggle={() => setOpen(open === g.label ? null : g.label)} onPick={() => setOpen(null)} />
          ))}
          {extra.map((l) => (
            <a key={l.label} href={l.href} className="rounded px-3 py-2 text-sm text-muted hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <a href={signIn} className="rounded px-3 py-2 text-sm font-medium text-ink hover:text-forest">
            Sign in
          </a>
          <span aria-hidden className="h-5 w-px bg-ink/15" />
          <a href={cta.href} className="btn btn-primary h-10 text-sm">
            {cta.label}
            <ArrowRight size={15} aria-hidden />
          </a>
        </div>
        <button type="button" className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded text-ink hover:bg-surface lg:hidden" aria-label="Open menu" aria-expanded={drawer} aria-controls="site-drawer" onClick={() => setDrawer(true)}>
          <MenuIcon size={20} aria-hidden />
        </button>
      </div>
      {drawer && (
        <div id="site-drawer" role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-ivory lg:hidden">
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
            <a href={cta.href} className="btn btn-primary btn-lg">
              {cta.label}
              <ArrowRight size={16} aria-hidden />
            </a>
            <a href={signIn} className="btn btn-secondary btn-lg">
              Sign in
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
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className={cx("inline-flex items-center gap-1 rounded px-3 py-2 text-sm hover:text-ink", open ? "text-ink" : "text-muted")}>
        {group.label}
        <ChevronDown size={14} aria-hidden className={cx("transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div id={id} className={cx("absolute left-0 top-full mt-2 rounded border border-line bg-white p-2 shadow-overlay", wide ? "w-[440px]" : "w-[320px]")}>
          <ul className={cx("grid", wide ? "grid-cols-2" : "grid-cols-1")}>
            {group.links.map((l) => (
              <li key={l.label}>
                <a href={l.href} onClick={onPick} className="block rounded px-3 py-2 hover:bg-surface">
                  <span className="block text-sm font-medium text-ink">{l.label}</span>
                  {l.hint && <span className="mt-0.5 block text-xs leading-5 text-muted">{l.hint}</span>}
                </a>
              </li>
            ))}
          </ul>
          {group.all && (
            <a href={group.all.href} onClick={onPick} className="mt-1 block border-t border-line px-3 pb-1 pt-3 text-sm font-medium text-brand-green hover:text-brand-green-hover">
              {group.all.label}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
