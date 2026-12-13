"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Notice } from "@/components/ui";

export function AcceptInvitation({ token, kind }: { token: string; kind: "workspace" | "platform" }) {
  const router = useRouter();
  const go = (path: string) => {
    router.replace(path);
    router.refresh();
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function accept() {
    setBusy(true);
    setError(null);
    const r = await act({ action: "accept_invitation", token });
    if (r.ok) {
      // Joined a workspace: open it. Beta access: set up a workspace (onboarding).
      go(kind === "workspace" ? "/app" : "/onboarding");
      return;
    }
    setBusy(false);
    setError(r.error);
  }
  return (
    <div className="space-y-3">
      {error && <Notice tone="error">{error}</Notice>}
      <Button variant="primary" onClick={accept} busy={busy}>
        Accept invitation
      </Button>
    </div>
  );
}
