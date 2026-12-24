"use client";

import { useRef, useState } from "react";
import { act } from "@/components/app/act";
import { Button } from "@/components/ui";

/** Starts the hosted checkout (server: owner only, gated, rate limited, test mode). One key per click series. */
/** With `addonPackId`, the add-on is priced by the server and paid in the same payment (C-127). Give the
 *  component a React key that changes with the add-on, so each choice gets its own idempotency key. */
export function BuyPack({ workspaceId, packId, addonPackId, name, label = "Buy", full = false }: { workspaceId: string; packId: string; addonPackId?: string | null; name: string; label?: string; full?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(crypto.randomUUID().replace(/-/g, ""));
  return (
    <div>
      <Button
        size={full ? "md" : "sm"}
        className={full ? "w-full" : undefined}
        busy={busy}
        aria-label={label === "Buy" ? `Buy ${name}` : undefined}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const r = await act({ action: "billing.checkout", workspaceId, packId, ...(addonPackId ? { addonPackId } : {}), idempotencyKey: key.current });
          if (!r.ok) {
            setBusy(false);
            return setError(r.error);
          }
          window.location.assign(r.url as string);
        }}
      >
        {label}
      </Button>
      {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
