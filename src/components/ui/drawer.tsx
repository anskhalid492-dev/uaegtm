"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { cx } from "./cx";
import { Icon } from "./icon";

/**
 * A side sheet: record previews, filters on small screens, mobile navigation.
 * Native modal <dialog> (focus trapped, page inert, Esc closes, focus returns to the opener).
 * Clicking the dimmed area outside the sheet closes it too.
 */
export function Drawer({
  open,
  title,
  onClose,
  side = "end",
  children,
  footer,
  hideTitle = false,
  width = "w-[min(24rem,calc(100vw-3rem))]",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  side?: "start" | "end";
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Keep the title for screen readers only (e.g. a navigation drawer whose content has its own heading). */
  hideTitle?: boolean;
  width?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A click on the backdrop lands on the <dialog> element itself, outside its content box.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cx(
        "fixed inset-y-0 m-0 h-full max-h-none max-w-none bg-white p-0 text-ink shadow-overlay backdrop:bg-ink/30",
        side === "end" ? "ms-auto me-0 border-s border-line" : "ms-0 me-auto border-e border-line",
        width,
      )}
    >
      <div className="flex h-full flex-col">
        <div className={cx("flex items-center gap-3 border-b border-line px-4", hideTitle ? "h-12 justify-end border-b-0" : "h-14")}>
          <h2 id={titleId} className={cx("min-w-0 flex-1 truncate text-base font-semibold", hideTitle && "sr-only")}>
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-muted hover:bg-surface hover:text-ink">
            <Icon icon={X} size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </dialog>
  );
}
