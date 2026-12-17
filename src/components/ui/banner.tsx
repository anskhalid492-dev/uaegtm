import { cx } from "./cx";

export type BannerTone = "info" | "warn" | "error";

const tones: Record<BannerTone, { box: string; title: string }> = {
  info: { box: "border-line bg-surface", title: "text-ink" },
  warn: { box: "border-warn/30 bg-warn-tint", title: "text-warn" },
  error: { box: "border-danger/30 bg-danger-tint", title: "text-danger" },
};

/**
 * A page-wide state that applies until it changes: test mode, maintenance, spending paused.
 * One at a time, at the top of the content. Not dismissible while it applies.
 */
export function Banner({ tone = "info", title, children, action, className }: { tone?: BannerTone; title: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  const t = tones[tone];
  return (
    <div role="status" className={cx("flex flex-wrap items-center gap-x-3 gap-y-1 rounded border px-4 py-2.5 text-sm", t.box, className)}>
      <span className={cx("font-semibold", t.title)}>{title}</span>
      {children && <span className="text-ink">{children}</span>}
      {action && <span className="ms-auto">{action}</span>}
    </div>
  );
}
