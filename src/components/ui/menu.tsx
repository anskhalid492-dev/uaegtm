"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";

export type MenuItem = {
  label: string;
  onSelect?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
};

/**
 * Row and overflow actions. Keyboard: Enter/Space/↓ open and focus the first item; ↑/↓, Home/End move;
 * Esc or Tab closes (Esc returns focus to the button). A click outside closes it.
 * Destructive items still go through ConfirmDialog after selection.
 * The list opens in a portal with fixed position, so tables and cards with overflow never clip it; it
 * flips above the button when there isn't room below, and follows the button when the page scrolls or resizes.
 */
export function Menu({ label, trigger, items, align = "end", buttonClassName }: { label: string; trigger: React.ReactNode; items: MenuItem[]; align?: "start" | "end"; buttonClassName?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const focusItem = (i: number) => {
    const els = list.current ? [...list.current.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')] : [];
    if (!els.length) return;
    els[(i + els.length) % els.length].focus({ preventScroll: true });
  };
  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  };

  // Place the list next to the button, in viewport coordinates (written straight to its style: no re-render).
  // Always placed, even while the button is still scrolling into view (smooth scrolling).
  const place = useCallback(() => {
    const el = list.current;
    if (!button.current || !el) return;
    const b = button.current.getBoundingClientRect();
    const gap = 4;
    const below = window.innerHeight - b.bottom;
    const top = below >= el.offsetHeight + gap + 8 || below >= b.top ? b.bottom + gap : Math.max(8, b.top - gap - el.offsetHeight);
    const left = align === "end" ? b.right - el.offsetWidth : b.left;
    el.style.top = `${top}px`;
    el.style.left = `${Math.min(Math.max(8, left), window.innerWidth - el.offsetWidth - 8)}px`;
  }, [align]);

  // Before paint, so the list never shows in the wrong place. (No visibility toggle: with reduced motion the
  // global 0.01ms transition keeps a just-shown element 'hidden' for a moment, and it can't take focus.)
  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    focusItem(0);
    // Follow the button when anything scrolls or the window resizes.
    const onMove = (e: Event) => {
      if (!list.current?.contains(e.target as Node)) place();
    };
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    const onDown = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, place]);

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
        className={cx(
          "inline-flex h-8 items-center justify-center gap-1 rounded px-2 text-sm",
          buttonClassName?.includes("bg-") ? "rounded-lg" : "text-muted hover:bg-surface hover:text-ink",
          buttonClassName,
        )}
      >
        {trigger}
      </button>
      {open &&
        createPortal(
          <div
            ref={list}
            id={menuId}
            role="menu"
            aria-label={label}
            onKeyDown={onListKey}
            style={{ top: 0, left: 0 }}
            className="fixed z-50 min-w-44 rounded border border-line bg-white py-1 shadow-overlay"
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
          </div>,
          document.body,
        )}
    </div>
  );
}
