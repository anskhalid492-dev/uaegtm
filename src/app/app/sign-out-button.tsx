"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";

/** Signs out of this device. `button` shows it as a secondary button (account page); default is a quiet link style. */
export function SignOutButton({ button = false }: { button?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={button ? buttonClass({ variant: "secondary" }) : "text-muted hover:text-ink disabled:opacity-50"}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => undefined);
        router.replace("/sign-in");
        router.refresh();
      }}
    >
      {button ? "Sign out of this device" : "Sign out"}
    </button>
  );
}
