"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { cx } from "./cx";
import { Icon } from "./icon";

const widths = { sm: "w-[min(28rem,calc(100vw-2rem))]", md: "w-[min(36rem,calc(100vw-2rem))]", lg: "w-[min(48rem,calc(100vw-2rem))]" } as const;

/**
 * A modal for forms and details. Native <dialog>: focus is trapped, Esc closes (unless
 * `dismissible={false}`, e.g. while saving), focus returns to the opener, the page behind is inert.
 * Title is required (it names the dialog for screen readers). Footer holds the actions, primary last.
 */
export function Dialog({
  open,
  title,
  description,
  children,
  footer,
  onClose,
  size = "sm",
  dismissible = true,
  showClose = true,
}: {
  open: boolean;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  onClose: () => void;
  size?: keyof typeof widths;
  dismissible?: boolean;
  showClose?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissible) onClose();
      }}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className={cx("m-auto max-h-[calc(100vh-2rem)] rounded border border-line-strong bg-white p-0 text-ink shadow-overlay backdrop:bg-ink/30", widths[size])}
    >
      <div className="flex items-start gap-3 p-5 pb-0">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          {description && (
            <div id={descId} className="mt-1 text-sm text-muted">
              {description}
            </div>
          )}
        </div>
        {showClose && dismissible && (
          <button type="button" onClick={onClose} aria-label="Close" className="-m-1 rounded p-1 text-muted hover:bg-surface hover:text-ink">
            <Icon icon={X} />
          </button>
        )}
      </div>
      <div className="p-5 text-sm">{children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
    </dialog>
  );
}
