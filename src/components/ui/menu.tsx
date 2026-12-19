"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cx } from "./cx";

export type MenuItem = { label: string; onSelect?: () => void; href?: string; danger?: boolean; disabled?: boolean };

/**
 * Row and overflow actions. Keyboard: Enter/Space/↓ open and focus the first item; ↑/↓, Home/End move;
 * Esc or Tab closes (Esc returns focus to the button). A click outside closes it.
 * Destructive items still go through ConfirmDialog after selection.
 */
export function Menu({ label, trigger, items, align = "end", buttonClassName }: { label: string; trigger: React.ReactNode; items: MenuItem[]; align?: "start" | "end"; buttonClassName?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const focusItem = (i: number) => {
    const els = list.current ? [...list.current.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')] : [];
    if (!els.length) return;
    els[(i + els.length) % els.length].focus();
  };
  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    focusItem(0);
    const onDown = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const onListKey = (e: React.KeyboardEvent) => {
    const els = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Tab") return setOpen(false);
    const to = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? els.length - 1 : null;
    if (to !== null) {
      e.preventDefault();
      focusItem(to);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  const itemClass = (i: MenuItem) =>
    cx(
      "flex w-full items-center px-3 py-2 text-left text-sm outline-none focus-visible:bg-surface hover:bg-surface",
      i.danger ? "text-danger" : "text-ink",
      i.disabled && "cursor-not-allowed opacity-50 hover:bg-transparent",
    );

  return (
    <div className="relative inline-block">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cx("inline-flex h-8 items-center justify-center gap-1 rounded px-2 text-sm", buttonClassName?.includes("bg-") ? "rounded-lg" : "text-muted hover:bg-surface hover:text-ink", buttonClassName)}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={list}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onListKey}
          className={cx("absolute top-full z-30 mt-1 min-w-44 rounded border border-line bg-white py-1 shadow-overlay", align === "end" ? "end-0" : "start-0")}
        >
          {items.map((i) =>
            i.href && !i.disabled ? (
              <Link key={i.label} href={i.href} role="menuitem" tabIndex={-1} className={itemClass(i)} onClick={() => close(false)}>
                {i.label}
              </Link>
            ) : (
              <button
                key={i.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={i.disabled || undefined}
                className={itemClass(i)}
                onClick={() => {
                  if (i.disabled) return;
                  close();
                  i.onSelect?.();
                }}
              >
                {i.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
