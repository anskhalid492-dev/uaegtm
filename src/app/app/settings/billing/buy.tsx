"use client";

import { useRef, useState } from "react";
import { act } from "@/components/app/act";
import { Button } from "@/components/ui";

/** Starts the hosted checkout (server: owner only, gated, rate limited, test mode). One key per click series. */
export function BuyPack({ workspaceId, packId, name }: { workspaceId: string; packId: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(crypto.randomUUID().replace(/-/g, ""));
  return (
    <div>
      <Button
        size="sm"
        busy={busy}
        aria-label={`Buy ${name}`}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const r = await act({ action: "billing.checkout", workspaceId, packId, idempotencyKey: key.current });
          if (!r.ok) {
            setBusy(false);
            return setError(r.error);
          }
          window.location.assign(r.url as string);
        }}
      >
        Buy
      </Button>
      {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
