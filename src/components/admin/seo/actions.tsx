"use client";
// Small Admin → SEO actions: start an audit (and follow its progress), and change an issue's status.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Notice, useToast } from "@/components/ui";
import { seoPost } from "./post";

export function RunAudit({ running }: { running: { done: number; total: number } | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // While an audit runs on the queue, refresh every few seconds to show progress and the result.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [running, router]);
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      {running && <span role="status" className="text-sm text-muted">Audit running: {running.done} of {running.total} pages</span>}
      {err && <span role="alert" className="text-sm text-danger">{err}</span>}
      <Button busy={busy} disabled={!!running} onClick={async () => { setBusy(true); setErr(null); const r = await seoPost({ op: "audit.start" }); setBusy(false); if (!r.ok) setErr(r.error); else router.refresh(); }}>Run audit now</Button>
    </span>
  );
}

export function IssueActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const set = async (s: "resolved" | "ignored" | "open", msg: string) => {
    setBusy(s);
    const r = await seoPost({ op: "issue.status", id, status: s });
    setBusy(null);
    if (!r.ok) setErr(r.error); else { toast({ title: msg }); router.refresh(); }
  };
  if (status === "fixed") return <span className="text-xs text-muted">Verified by the last audit</span>;
  return (
    <span className="inline-flex flex-wrap justify-end gap-1">
      {err && <Notice tone="error">{err}</Notice>}
      {status === "open" && <Button size="sm" variant="secondary" busy={busy === "resolved"} onClick={() => void set("resolved", "Marked resolved. The next audit checks it.")}>Mark resolved</Button>}
      {status === "open" && <Button size="sm" variant="quiet" busy={busy === "ignored"} onClick={() => void set("ignored", "Ignored: it stays out of the open list.")}>Ignore</Button>}
      {status !== "open" && <Button size="sm" variant="quiet" busy={busy === "open"} onClick={() => void set("open", "Reopened.")}>Reopen</Button>}
    </span>
  );
}
