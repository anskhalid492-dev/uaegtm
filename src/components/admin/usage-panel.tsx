// Infrastructure usage (C-50): the foundation for a later Admin → System → Infrastructure usage page.
import { Notice, Panel, StatusBadge } from "@/components/ui";
import type { UsageReading } from "@/lib/usage/analytics";
import type { Decision } from "@/lib/usage/guard";

const num = (n: number | null, metric?: string) => {
  if (n === null) return "—";
  if (metric?.endsWith("Bytes")) return `${(n / 1e9).toFixed(2)} GB`;
  return n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(Math.round(n));
};

export function UsagePanel({ state }: { state: { ok: true; reading: UsageReading; cycleKnown: boolean; decision: Decision } | { ok: false; reason: string } }) {
  return (
    <Panel title="Infrastructure usage" description="Whole Cloudflare account, this billing period, from Cloudflare's analytics (which can lag by up to a few hours). Limits keep a 20% safety margin." className="mb-6">
      {!state.ok ? (
        <Notice tone="info">{state.reason}. Benchmarks and bulk loads stay paused until usage can be read.</Notice>
      ) : (
        <div className="space-y-3 text-sm">
          {!state.cycleKnown && <Notice tone="info">Billing day not set (BILLING_CYCLE_DAY): showing the last 31 days, which can only overstate usage.</Notice>}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-1 pe-3 font-medium">Metric</th>
                  <th className="py-1 pe-3 text-right font-medium">Used</th>
                  <th className="py-1 pe-3 text-right font-medium">Included</th>
                  <th className="py-1 pe-3 text-right font-medium">Left before the margin</th>
                  <th className="py-1 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {state.decision.lines.map((l) => (
                  <tr key={l.metric} className="border-t border-line">
                    <td className="py-1 pe-3">
                      {l.label}
                      {state.reading.notes[l.metric] && <span className="block text-xs text-muted">Read {state.reading.notes[l.metric]}</span>}
                      {l.used === null && state.reading.unavailable[l.metric] && <span className="block text-xs text-muted">{state.reading.unavailable[l.metric]}</span>}
                    </td>
                    <td className="py-1 pe-3 text-right tabular-nums">{num(l.used, l.metric)}</td>
                    <td className="py-1 pe-3 text-right tabular-nums">{num(l.included, l.metric)}</td>
                    <td className="py-1 pe-3 text-right tabular-nums">{l.used === null ? "—" : num(Math.max(0, l.limit - l.used), l.metric)}</td>
                    <td className="py-1">
                      <StatusBadge tone={l.used === null ? "error" : l.ok ? "ok" : "warn"}>{l.used === null ? "Unavailable" : l.ok ? "Within" : "Over margin"}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {Object.keys(state.reading.databaseSizes).length > 0 && (
            <p className="text-muted">
              Largest database: {num(Math.max(...Object.values(state.reading.databaseSizes)), "Bytes")} of 10 GB per database. Estimated charges beyond the plan this period: ${state.decision.estimatedChargesUsd.toFixed(2)}.
            </p>
          )}
          {state.decision.reasons.length > 0 && <Notice tone="warn" title="Bulk work would pause now">{state.decision.reasons.join(" · ")}</Notice>}
        </div>
      )}
    </Panel>
  );
}
