"use client";

// Export flow: choose contact fields, see what the export holds and costs (server preview), confirm
// with a one-time idempotency key (charged once, fields unlocked for the workspace), then the browser
// downloads the CSV, streamed by the server and never stored. Re-downloads are free for 7 days.

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { act } from "@/components/app/act";
import { CreditQuote, type CreditQuoteData } from "@/components/app/credit-quote";
import { Button, Choice, ConfirmDialog, Notice, useToast } from "@/components/ui";

type Quote = CreditQuoteData;
type Preview = {
  requested: number;
  included: number;
  excluded: number;
  quote: Quote;
};

const n = (x: number) => x.toLocaleString("en-US");
const key = () => crypto.randomUUID().replace(/-/g, "");
const FIELD_LABEL = {
  people: { email: "Emails", phone: "Direct phones" },
  companies: { email: "General emails", phone: "Main phones" },
} as const;

export const downloadUrl = (id: string) => `/api/app/exports/${id}/download`;

export function ExportButton({
  workspaceId,
  kind,
  listId,
  refs,
  label = "Export CSV",
  onDone,
}: {
  workspaceId: string;
  kind: "people" | "companies";
  listId?: string;
  refs?: string[];
  label?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [fields, setFields] = useState<("email" | "phone")[]>(["email"]);
  const [res, setRes] = useState<{ sig: string; at: number; preview: Preview | null; err: { message: string; code?: string } | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const idem = useRef(key());
  const selection = listId ? { kind, listId, fields } : { kind, refs, fields };
  const sig = JSON.stringify(selection);
  const current = res && res.sig === sig && res.at === nonce ? res : null;
  const preview = current?.preview ?? null;
  const err = current?.err ?? null;

  useEffect(() => {
    if (!open || !nonce) return;
    let live = true;
    idem.current = key();
    void act({ action: "export.preview", workspaceId, ...selection }).then((r) => {
      if (live) setRes({ sig, at: nonce, preview: r.ok ? (r.preview as Preview) : null, err: r.ok ? null : { message: r.error, code: r.code } });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for the selection
  }, [open, nonce, sig, workspaceId]);

  async function confirm() {
    if (!preview) return;
    setBusy(true);
    const r = await act({ action: "export.confirm", workspaceId, ...selection, token: preview.quote.token, idempotencyKey: idem.current });
    setBusy(false);
    if (!r.ok) {
      // A changed cost comes back with the new quote: show it, and the customer decides again.
      const q = r.quote as Quote | undefined;
      return setRes({ sig, at: nonce, preview: q ? { ...preview, quote: q } : preview, err: { message: r.error, code: r.code } });
    }
    const e = r.export as { id: string; records: number; credits: number };
    setOpen(false);
    toast({
      title: `Export of ${n(e.records)} ${e.records === 1 ? "record" : "records"} confirmed${e.credits ? ` for ${n(e.credits)} ${e.credits === 1 ? "credit" : "credits"}` : ""}. Your download has started.`,
      body: "Download it again for free from Exports for 7 days.",
    });
    onDone?.();
    router.refresh(); // balance and history
    window.location.assign(downloadUrl(e.id));
  }

  const q = preview?.quote;
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setOpen(true);
          setNonce((x) => x + 1);
        }}
      >
        {label}
      </Button>
      <ConfirmDialog open={open} title="Export to CSV" confirmLabel={q && q.total > 0 ? "Confirm and use credits" : "Export"} tone="primary" busy={busy} confirmDisabled={!q || !q.enough} onCancel={() => setOpen(false)} onConfirm={confirm}>
        <div className="space-y-4 text-sm">
          <fieldset className="space-y-2">
            <legend className="font-medium">Contact details to include</legend>
            {(["email", "phone"] as const).map((f) => (
              <Choice key={f} label={FIELD_LABEL[kind][f]} checked={fields.includes(f)} onChange={(e) => setFields((x) => (e.target.checked ? [...x, f] : x.filter((y) => y !== f)))} />
            ))}
            <p className="text-xs text-muted">Names, titles, companies and locations are always included.</p>
          </fieldset>
          {!preview && !err && <p className="text-muted">Calculating…</p>}
          {err && <Notice tone={err.code === "quote_changed" ? "info" : err.code ? "warn" : "error"}>{err.code === "quote_changed" ? "The cost changed since you reviewed it. Nothing was charged. The new cost is below: confirm again if it's still right." : err.message}</Notice>}
          {q && preview && (
            <CreditQuote
              quote={q}
              records={[
                ["Records", preview.included],
                ["Not available (left out)", preview.excluded],
              ]}
              note="Unlocked details stay available to your workspace. If the download stops, download it again from Exports at no cost for 7 days."
            />
          )}
        </div>
      </ConfirmDialog>
    </>
  );
}
