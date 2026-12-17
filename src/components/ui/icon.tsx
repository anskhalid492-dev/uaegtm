import type { LucideIcon } from "lucide-react";
import { cx } from "./cx";

/**
 * One icon set everywhere: Lucide (W0, founder-approved). Import the icon itself from
 * "lucide-react" and pass it in, so only the icons we use are bundled.
 * Decorative by default (hidden from screen readers); give `label` when the icon alone carries meaning.
 */
export function Icon({ icon: Glyph, label, size = 16, className }: { icon: LucideIcon; label?: string; size?: number; className?: string }) {
  return (
    <Glyph
      size={size}
      strokeWidth={1.75}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable="false"
      className={cx("shrink-0", className)}
    />
  );
}
