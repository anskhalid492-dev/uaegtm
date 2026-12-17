import { Check } from "lucide-react";
import { cx } from "./cx";
import { Icon } from "./icon";

/** A short sequence (checkout, import). Only real steps; the current one is announced as such. */
export function Steps({ steps, current, label = "Progress" }: { steps: string[]; current: number; label?: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
        {steps.map((s, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={s} aria-current={now ? "step" : undefined} className="flex items-center gap-2">
              <span
                className={cx(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                  done && "border-brand-green bg-brand-green text-white",
                  now && "border-brand-green text-brand-green-hover",
                  !done && !now && "border-line-strong text-muted",
                )}
              >
                {done ? <Icon icon={Check} size={14} /> : i + 1}
              </span>
              <span className={cx(now ? "font-medium text-ink" : "text-muted")}>
                {s}
                {done && <span className="sr-only"> (done)</span>}
              </span>
              {i < steps.length - 1 && <span aria-hidden className="mx-1 h-px w-6 bg-line-strong" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
