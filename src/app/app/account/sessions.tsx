"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ConfirmDialog, DataTable, Notice, StatusBadge, type Column } from "@/components/ui";

export type SessionRow = { id: string; current: boolean; device: string; lastActive: string; sortKey: number };

const columns: Column<SessionRow>[] = [
  { key: "device", header: "Device", render: (r) => <span className="font-medium">{r.device}</span> },
  { key: "last", header: "Last active (UAE)", sortValue: (r) => r.sortKey, render: (r) => r.lastActive },
  { key: "state", header: "", render: (r) => (r.current ? <StatusBadge tone="ok">This device</StatusBadge> : null) },
];

async function call(path: string) {
  const res = await fetch(`/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  return res.ok;
}

export function Sessions({ rows }: { rows: SessionRow[] }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<"others" | "all" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const others = rows.filter((r) => !r.current).length;

  async function run() {
    setBusy(true);
    setError(null);
    const ok = await call(confirm === "all" ? "/revoke-sessions" : "/revoke-other-sessions");
    if (!ok) {
      setBusy(false);
      setConfirm(null);
      setError("Couldn't sign out those devices. Try again.");
      return;
    }
    setBusy(false);
    setConfirm(null);
    if (confirm === "all") router.replace("/sign-in");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <DataTable caption="Signed-in devices" columns={columns} rows={rows} rowKey={(r) => r.id} empty={{ title: "No active sessions" }} />
      {error && <Notice tone="error" title={error} />}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={others === 0} onClick={() => setConfirm("others")}>
          Sign out other devices
        </Button>
        <Button variant="danger" onClick={() => setConfirm("all")}>
          Sign out everywhere
        </Button>
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "all" ? "Sign out everywhere?" : "Sign out other devices?"}
        confirmLabel={confirm === "all" ? "Sign out everywhere" : "Sign out other devices"}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={run}
      >
        {confirm === "all"
          ? "Every device, including this one, is signed out. You'll need a new sign-in link to come back."
          : `${others} other ${others === 1 ? "device is" : "devices are"} signed out. This device stays signed in.`}
      </ConfirmDialog>
    </div>
  );
}
