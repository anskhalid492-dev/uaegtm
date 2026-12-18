"use client";

// Workspace status of the records on screen (C-71 /api/app/status): which of the member's lists hold
// each one, and whether its email / phone is already unlocked in this workspace. One request per page
// of results; refreshed after a reveal or a list change. Fails soft: no status means nothing extra is
// shown (the Reveal button still works and the server still charges only for locked fields).

import { useCallback, useEffect, useState } from "react";

export type FieldState = "unlocked" | "locked" | "none";
export type RecordStatus = { available: boolean; lists: { id: string; name: string; saved: boolean }[]; contact: { email: FieldState; phone: FieldState } | null };

export function useRecordStatus(workspaceId: string, refs: string[], enabled = true) {
  const key = refs.join(",");
  const [state, setState] = useState<{ key: string; status: Record<string, RecordStatus> }>({ key: "", status: {} });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled || !key) return;
    const ctl = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/app/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workspaceId, refs: key.split(",") }), signal: ctl.signal });
        if (!res.ok) return;
        const j = (await res.json()) as { status?: Record<string, RecordStatus> };
        if (!ctl.signal.aborted && j.status) setState({ key, status: j.status });
      } catch {
        /* status is optional */
      }
    })();
    return () => ctl.abort();
  }, [workspaceId, key, enabled, tick]);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { status: state.key === key ? state.status : {}, refresh };
}
