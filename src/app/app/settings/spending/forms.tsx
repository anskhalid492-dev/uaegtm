"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Input, useToast } from "@/components/ui";
import { cx } from "@/components/ui";

/** Usage against a limit; turns amber at 80% and red at 100%. */
export function Meter({ used, limit, label }: { used: number; limit: number | null; label: string }) {
  const pct = limit === null ? 0 : limit === 0 ? (used > 0 ? 100 : 0) : Math.min(100, (used / limit) * 100);
  const tone = pct >= 100 ? "bg-[#B42318]" : pct >= 80 ? "bg-[#B54708]" : "bg-brand-green";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{used.toLocaleString("en-US")} credits used this month</span>
        <span className="text-muted">{limit === null ? "No limit set" : `of ${limit.toLocaleString("en-US")}`}</span>
      </div>
      <div role="meter" aria-label={`${label} usage this month`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#ECEFE9]">
        <span className={cx("block h-full rounded-full", tone)} style={{ width: `${limit === null ? 0 : Math.max(pct, used > 0 ? 1 : 0)}%` }} />
      </div>
      {limit !== null && pct >= 100 && <p className="mt-2 text-[13px] font-medium text-[#B42318]">Limit reached. Reveals and exports are paused until the limit is raised or the month ends.</p>}
      {limit !== null && pct >= 80 && pct < 100 && <p className="mt-2 text-[13px] font-medium text-[#B54708]">Over 80% of the limit is used.</p>}
    </div>
  );
}

export function WorkspaceLimitForm({ workspaceId, current }: { workspaceId: string; current: number | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const [value, setValue] = useState(current === null ? "" : String(current));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(limit: string | null) {
    setBusy(true);
    setError(null);
    const r = await act({ action: "credits.set_workspace_limit", workspaceId, monthlyLimit: limit });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast({ title: limit === null ? "Monthly limit removed" : "Monthly limit saved" });
    if (limit === null) setValue("");
    router.refresh();
  }
  return (
    <form className="flex flex-wrap items-end gap-2 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); save(value.trim() === "" ? null : value.trim()); }}>
      <label className="block">
        <span className="block text-xs font-medium text-muted">Your monthly limit (credits)</span>
        <Input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="No limit" className="mt-1 w-48" aria-describedby="ws-limit-help" />
      </label>
      <Button type="submit" size="sm" disabled={busy}>{current === null ? "Set limit" : "Save limit"}</Button>
      {current !== null && <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => save(null)}>Remove limit</Button>}
      <p id="ws-limit-help" className="w-full text-[12.5px] text-muted">Leave empty for no limit. Lowering it below what&apos;s already used this month stops further spending until next month.</p>
      {error && <p role="alert" className="w-full text-[13px] font-medium text-[#B42318]">{error}</p>}
    </form>
  );
}
