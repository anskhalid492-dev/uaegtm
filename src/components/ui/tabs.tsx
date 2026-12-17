"use client";

import { useId, useRef, useState } from "react";
import { cx } from "./cx";

export type TabItem = { id: string; label: string; content: React.ReactNode };

/**
 * Sections within one page. Keyboard: ←/→ move between tabs (and select), Home/End jump; Tab moves
 * into the panel. Controlled (`value` + `onChange`, e.g. synced to the URL) or uncontrolled.
 * For tabs that are separate pages, use links in the page header instead (e.g. admin credit tabs).
 */
export function Tabs({ label, tabs, value, defaultValue, onChange, className }: { label: string; tabs: TabItem[]; value?: string; defaultValue?: string; onChange?: (id: string) => void; className?: string }) {
  const [inner, setInner] = useState(defaultValue ?? tabs[0]?.id);
  const current = value ?? inner;
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (id: string, focus = false) => {
    if (value === undefined) setInner(id);
    onChange?.(id);
    if (focus) refs.current[tabs.findIndex((t) => t.id === id)]?.focus();
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = tabs.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (to === null) return;
    e.preventDefault();
    select(tabs[to].id, true);
  };
  return (
    <div className={className}>
      <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t, i) => {
          const on = t.id === current;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", on ? "border-brand-green text-ink" : "border-transparent text-muted hover:text-ink")}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`${base}-panel-${t.id}`} aria-labelledby={`${base}-tab-${t.id}`} hidden={t.id !== current} tabIndex={0} className="pt-4 outline-none">
          {t.id === current && t.content}
        </div>
      ))}
    </div>
  );
}
