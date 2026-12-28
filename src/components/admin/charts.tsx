// Small server-rendered charts for the admin. Values always come from the database (src/lib/admin/trends.ts);
// the chart only draws them. Each chart names its total in text, so nothing is shown by colour or shape alone.
import { formatCount } from "@/lib/format";
import type { TrendPoint } from "@/lib/admin/trends";

const W = 320;
const H = 88;

function shortDay(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Daily bars for one measure. Zero days draw a faint baseline tick so an empty range still reads as "nothing happened". */
export function TrendBars({ title, points, unit }: { title: string; points: TrendPoint[]; unit: string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const sum = points.reduce((a, b) => a + b.value, 0);
  const n = points.length;
  const gap = n > 40 ? 1 : 2;
  const bw = Math.max(1, (W - gap * (n - 1)) / n);
  const peak = points.reduce((a, b) => (b.value > a.value ? b : a), points[0] ?? { day: "", value: 0 });
  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-muted">{title}</span>
        <span className="text-lg font-semibold tabular-nums">
          {formatCount(sum)}
          <span className="ml-1 text-xs font-normal text-muted">{unit}</span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${title}: ${formatCount(sum)} ${unit} over the last ${n} days${sum > 0 ? `; busiest day ${shortDay(peak.day)} with ${formatCount(peak.value)}` : ""}.`}
        className="mt-2 block h-[88px] w-full"
      >
        <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} stroke="var(--color-line)" strokeWidth="1" />
        {points.map((p, i) => {
          const h = p.value === 0 ? 0 : Math.max(2, (p.value / max) * (H - 6));
          return (
            <rect key={p.day} x={i * (bw + gap)} y={H - 1 - h} width={bw} height={h} rx={bw > 4 ? 1.5 : 0} fill="var(--color-brand-green)">
              <title>{`${shortDay(p.day)}: ${formatCount(p.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <div aria-hidden className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{points[0] ? shortDay(points[0].day) : ""}</span>
        <span>{points.at(-1) ? shortDay(points.at(-1)!.day) : ""}</span>
      </div>
    </figure>
  );
}

/** A labelled share bar (e.g. data sources by usage permission). Segments carry their counts in the legend. */
export function ShareBar({ label, parts }: { label: string; parts: Array<{ label: string; value: number; tone: "olive" | "sage" | "warn" | "line" }> }) {
  const sum = parts.reduce((a, b) => a + b.value, 0);
  const fill = { olive: "var(--color-brand-green)", sage: "#b9cbbd", warn: "var(--color-warn)", line: "var(--color-line-strong)" } as const;
  return (
    <div>
      <div role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(", ")}`} className="flex h-2 overflow-hidden rounded-full bg-surface">
        {sum > 0 && parts.map((p) => (p.value > 0 ? <span key={p.label} style={{ width: `${(p.value / sum) * 100}%`, background: fill[p.tone] }} /> : null))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {parts.map((p) => (
          <li key={p.label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-sm" style={{ background: fill[p.tone] }} />
            {p.label} <span className="font-medium tabular-nums text-ink">{formatCount(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
