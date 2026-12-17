"use client";

import { cloneElement, isValidElement, useId, useState } from "react";
import { cx } from "./cx";

/**
 * A short explanation of an icon or term, shown on hover and keyboard focus; Esc hides it.
 * The trigger must be focusable (a button or link). Never put required information only here.
 */
export function Tooltip({ content, children, side = "top" }: { content: string; children: React.ReactElement<Record<string, unknown>>; side?: "top" | "bottom" }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = isValidElement(children) ? cloneElement(children, { "aria-describedby": id }) : children;
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {trigger}
      <span
        role="tooltip"
        id={id}
        className={cx(
          "pointer-events-none absolute start-1/2 z-30 w-max max-w-64 -translate-x-1/2 rounded bg-ink px-2 py-1 text-xs text-white shadow-overlay",
          side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
          !open && "hidden",
        )}
      >
        {content}
      </span>
    </span>
  );
}
