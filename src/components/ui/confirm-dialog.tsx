"use client";

import { useEffect, useRef } from "react";
import { Button } from "./button";

/**
 * Asks before a destructive or irreversible action. Native <dialog>: focus is trapped,
 * Esc cancels, and focus returns to the button that opened it.
 * The confirm button names the action ("Delete source"), never just "OK".
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  tone = "danger",
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: React.ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
  busy?: boolean;
  /** Keeps the confirm button off until an extra step (a checkbox, typed name) is done. */
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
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
        if (!busy) onCancel();
      }}
      aria-labelledby="confirm-dialog-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded border border-line-strong bg-white p-0 text-ink shadow-lg backdrop:bg-ink/30"
    >
      <div className="space-y-2 p-5">
        <h2 id="confirm-dialog-title" className="text-base font-semibold">
          {title}
        </h2>
        {children && <div className="text-sm text-muted">{children}</div>}
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant={tone} onClick={onConfirm} busy={busy} disabled={confirmDisabled} autoFocus={tone === "primary"}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
