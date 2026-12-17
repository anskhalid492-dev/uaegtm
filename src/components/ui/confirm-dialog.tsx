"use client";

import { Button } from "./button";
import { Dialog } from "./dialog";

/**
 * Asks before a destructive or irreversible action. Built on Dialog (W0): focus is trapped,
 * Esc cancels (not while busy), and focus returns to the button that opened it.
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
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onCancel}
      dismissible={!busy}
      showClose={false}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant={tone} onClick={onConfirm} busy={busy} disabled={confirmDisabled} autoFocus={tone === "primary"}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children && <div className="text-muted">{children}</div>}
    </Dialog>
  );
}
