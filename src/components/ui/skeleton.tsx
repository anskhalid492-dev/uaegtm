import { cx } from "./cx";

/** A placeholder shaped like the content that is loading. Pulses unless reduced motion is on (global). */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("block animate-pulse rounded bg-surface", className)} />;
}

/** A loading block: announced once as "Loading", with skeleton lines inside. */
export function SkeletonBlock({ lines = 3, label = "Loading", className }: { lines?: number; label?: string; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cx("space-y-2.5", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cx("h-3", i === lines - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}
