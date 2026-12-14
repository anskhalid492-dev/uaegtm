"use client";

// Generates a privacy key (suppression hashing, contact de-duplication or contact encryption) in this browser. The value is shown once for the
// admin to paste into a Worker secret; it is never sent to or stored by the app.
import { useState } from "react";
import { secondaryButtonClass } from "@/components/admin/auth-frame";

export function PrivacyKeyGenerator({ nextVersion, worker, prefix = "PRIVACY_HASH_KEY" }: { nextVersion: number; worker: string; prefix?: string }) {
  const [value, setValue] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const name = `${prefix}_${nextVersion}`;
  function generate() {
    const b = crypto.getRandomValues(new Uint8Array(32));
    setValue(btoa(String.fromCharCode(...b)));
    setCopied(false);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(value ?? "");
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="space-y-3 px-4 py-3 text-sm">
      <p className="text-muted">
        {nextVersion === 1 ? "No key is set yet. " : "To rotate, add the next version; keep the existing ones. "}
        Generate a value, then add it in Cloudflare as a secret named <span className="font-mono">{name}</span> on the <span className="font-mono">{worker}</span> Worker (type Secret). The value is created in this browser and never sent to the app.
      </p>
      {value ? (
        <div className="space-y-1.5 rounded border border-line p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs font-medium">{name}</span>
            <button type="button" onClick={copy} className={secondaryButtonClass}>
              {copied ? "Copied" : "Copy value"}
            </button>
          </div>
          <code className="block break-all font-mono text-xs text-muted">{value}</code>
        </div>
      ) : (
        <button type="button" onClick={generate} className={secondaryButtonClass}>
          Generate {name}
        </button>
      )}
    </div>
  );
}
