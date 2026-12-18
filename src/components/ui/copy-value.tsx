"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Icon } from "./icon";

/** An identifier people may need to quote (order, export, review). Mono text plus a copy button. */
export function CopyValue({ value, label = "Copy", display, iconOnly = false }: { value: string; label?: string; display?: string; /** Only the copy button (the caller shows the value). */ iconOnly?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="inline-flex items-center gap-1">
      {!iconOnly && <span className="font-mono text-xs text-ink">{display ?? value}</span>}
      <button
        type="button"
        aria-label={`${label} ${display ?? value}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            // Clipboard blocked (permissions): the value is still visible to select by hand.
          }
        }}
        className="rounded p-1 text-muted hover:bg-surface hover:text-ink"
      >
        <Icon icon={copied ? Check : Copy} size={14} />
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </span>
  );
}
