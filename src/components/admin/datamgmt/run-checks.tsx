"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import { adminPost } from "./api";

export function RunChecks({ sourceId, label }: { sourceId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-2">
      {err && <span className="text-xs text-danger">{err}</span>}
      <Button
        size="sm"
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const r = await adminPost("/api/admin/datamgmt", { action: "checks.run", sourceId });
          setBusy(false);
          if (!r.ok) return setErr(r.error);
          router.refresh();
        }}
      >
        {busy ? "Checking…" : label}
      </Button>
    </span>
  );
}
