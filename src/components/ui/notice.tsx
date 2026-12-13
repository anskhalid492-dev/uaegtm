import { cx } from "./cx";

export type NoticeTone = "info" | "success" | "warn" | "error";

const tones: Record<NoticeTone, string> = {
  info: "border-line-strong bg-surface",
  success: "border-brand-green bg-brand-green-tint",
  warn: "border-warn bg-warn-tint",
  error: "border-danger bg-danger-tint",
};

/**
 * An inline message about the current page. Errors and warnings are announced to screen readers.
 * The tone is shown by the border and the title, never by colour alone.
 */
export function Notice({ tone = "info", title, children, className }: { tone?: NoticeTone; title?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div role={tone === "error" ? "alert" : tone === "warn" ? "status" : undefined} className={cx("border-s-2 px-4 py-3 text-sm", tones[tone], className)}>
      {title && <p className={cx("font-medium", tone === "error" && "text-danger", tone === "warn" && "text-warn")}>{title}</p>}
      {children && <div className={cx("max-w-prose text-ink", title && "mt-1")}>{children}</div>}
    </div>
  );
}
