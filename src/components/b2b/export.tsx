"use client";

// Export flow: what to export (ticked rows, a list, or every record matching the current search), which
// contact fields, and where (CSV download or the member's own Google Sheets). The server previews what
// the export holds and costs; a whole result is frozen at that moment, so exactly the quoted records
// are exported. Confirming charges once (idempotency key) and unlocks the fields for the workspace.
// CSV: the browser downloads it, streamed and never stored. Google Sheets: delivered in the background;
// progress, retry and a free CSV fallback are on the Exports page. Local businesses: basic details
// only, no contact columns and no credits (C-91 A).

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { act } from "@/components/app/act";
import { CreditQuote, type CreditQuoteData } from "@/components/app/credit-quote";
import { ChevronDown, Download } from "lucide-react";
import { Button, Choice, ConfirmDialog, Field, Icon, Input, Notice, Select, useToast } from "@/components/ui";
import { toolClass } from "@/components/search/toolbar";

type Quote = CreditQuoteData;
type Preview = { requested: number; included: number; excluded: number; quote: Quote; snapshot: string | null };
type Kind = "people" | "companies" | "businesses";
type SheetsStatus = { available: boolean; reason: string | null; connection: { connected: boolean; email: string | null; problem: "reconnect" | null } };
type Picked = { id: string; title: string; sheets: string[] };
type Where = "xlsx" | "csv" | "sheets";
type Scope = "selected" | "first" | "all";
type SheetMode = "new_spreadsheet" | "new_sheet" | "append" | "replace";

const n = (x: number) => x.toLocaleString("en-US");
const key = () => crypto.randomUUID().replace(/-/g, "");
const FIELD_LABEL = {
  people: { email: "Emails", phone: "Direct phones" },
  companies: { email: "General emails", phone: "Main phones" },
} as const;
const ALWAYS: Record<Kind, string> = {
  people: "Names, titles, companies and locations are always included.",
  companies: "Company names, domains, industries, sizes and locations are always included.",
  businesses: "Business name, category, emirate, area and website. No contact details, and no credits are used.",
};
const RESUME = "uaegtm-export-resume";

/** CSV by default; `xlsx` downloads the same export as a styled Excel workbook (C-154). */
export const downloadUrl = (id: string, format: "csv" | "xlsx" = "csv") => `/api/app/exports/${id}/download${format === "xlsx" ? "?format=xlsx" : ""}`;

/** Sends the browser to a same-origin POST route (connect / pick), coming back to this page. */
function postTo(action: string, workspaceId: string) {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = action;
  for (const [k, v] of Object.entries({ workspaceId, back: window.location.pathname })) {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = v;
    f.appendChild(i);
  }
  document.body.appendChild(f);
  f.submit();
}

export function ExportButton({
  workspaceId,
  kind,
  listId,
  refs,
  search,
  total,
  label = "Export",
  onDone,
  toolbar = false,
}: {
  /** Styled as a search-toolbar control (same height as the search box). */
  toolbar?: boolean;
  workspaceId: string;
  kind: Kind;
  listId?: string;
  /** Ticked rows (when any). */
  refs?: string[];
  /** The current search filters: offers "every matching record", re-run on the server. */
  search?: unknown;
  /** The result count shown on the page, for the label only (the server's count is what's charged). */
  total?: { value: number; approximate: boolean } | null;
  label?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const id = `${kind}:${listId ?? "search"}`;
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [fields, setFields] = useState<("email" | "phone")[]>(kind === "businesses" ? [] : ["email"]);
  const hasRefs = !!refs?.length;
  const [scope, setScope] = useState<Scope>(hasRefs || !search ? "selected" : "all");
  // "The first N matching records": typed freely, applied on Enter or when the box loses focus.
  const [takeDraft, setTakeDraft] = useState("500");
  const [take, setTake] = useState(500);
  const [where, setWhere] = useState<Where>("xlsx");
  const [mode, setMode] = useState<SheetMode>("new_spreadsheet");
  const [sheetName, setSheetName] = useState("");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [existingSheet, setExistingSheet] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [sheets, setSheets] = useState<SheetsStatus | null>(null);
  const [res, setRes] = useState<{ sig: string; at: number; preview: Preview | null; err: { message: string; code?: string } | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const idem = useRef(key());

  const useAll = (scope === "all" || scope === "first") && !!search;
  const selection = listId ? { kind, listId, fields } : useAll ? (scope === "first" ? { kind, search, take, fields } : { kind, search, fields }) : { kind, refs, fields };
  const applyTake = () => {
    const v = Number(takeDraft.replace(/[^0-9]/g, ""));
    if (Number.isInteger(v) && v >= 1) {
      setTake(v);
      setTakeDraft(String(v));
    } else setTakeDraft(String(take));
  };
  const sig = JSON.stringify(selection);
  const current = res && res.sig === sig && res.at === nonce ? res : null;
  const preview = current?.preview ?? null;
  const err = current?.err ?? null;

  // Coming back from Google (connected, or a spreadsheet picked): reopen this dialog where it was.
  useEffect(() => {
    const url = new URL(window.location.href);
    const flag = url.searchParams.get("sheets");
    let saved: { id: string; scope: Scope; fields: ("email" | "phone")[]; refs?: string[] } | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(RESUME) ?? "null");
    } catch {
      saved = null;
    }
    if (!flag || !saved || saved.id !== id) return;
    sessionStorage.removeItem(RESUME);
    url.searchParams.delete("sheets");
    const pick = url.searchParams.get("pick");
    url.searchParams.delete("pick");
    window.history.replaceState(null, "", url.toString());
    // Restoring saved state after a redirect is the point of this effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    setScope(saved.scope);
    setFields(saved.fields);
    setWhere("sheets");
    setOpen(true);
    setNonce((x) => x + 1);
    /* eslint-enable react-hooks/set-state-in-effect */
    if (flag === "picked" && pick)
      void act({ action: "sheets.picked", workspaceId, pickId: pick }).then((r) => {
        if (r.ok) {
          const s = r.spreadsheet as Picked;
          setPicked(s);
          setMode("new_sheet");
          setExistingSheet(s.sheets[0] ?? "");
        } else toast({ title: r.error, tone: "info" });
      });
    else if (flag !== "connected") toast({ title: flag === "cancelled" ? "Google Sheets wasn't connected." : "That didn't work. Try again.", tone: "info" });
  }, [id, workspaceId, toast]);

  useEffect(() => {
    if (!open || !nonce) return;
    let live = true;
    idem.current = key();
    void act({ action: "export.preview", workspaceId, ...selection }).then((r) => {
      if (live) setRes({ sig, at: nonce, preview: r.ok ? (r.preview as Preview) : null, err: r.ok ? null : { message: r.error, code: r.code } });
    });
    if (!sheets)
      void act({ action: "sheets.status", workspaceId }).then((r) => {
        if (live && r.ok) setSheets(r as unknown as SheetsStatus);
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for the selection
  }, [open, nonce, sig, workspaceId]);

  const remember = () => sessionStorage.setItem(RESUME, JSON.stringify({ id, scope, fields }));

  const destination = (): Record<string, unknown> =>
    mode === "new_spreadsheet"
      ? { mode }
      : mode === "new_sheet"
        ? { mode, spreadsheetId: picked?.id, sheetTitle: sheetName.trim() || undefined }
        : { mode, spreadsheetId: picked?.id, sheetTitle: existingSheet, confirmReplace: mode === "replace" ? confirmReplace : undefined };

  async function confirm() {
    if (!preview) return;
    setBusy(true);
    // A whole result is confirmed by its frozen snapshot, never by re-running the search.
    const sel = preview.snapshot ? { kind, fields, snapshot: preview.snapshot } : selection;
    const r =
      where === "sheets"
        ? await act({ action: "sheets.export.confirm", workspaceId, ...sel, destination: destination(), token: preview.quote.token, idempotencyKey: idem.current })
        : await act({ action: "export.confirm", workspaceId, ...sel, token: preview.quote.token, idempotencyKey: idem.current });
    setBusy(false);
    if (!r.ok) {
      // A changed cost comes back with the new quote: show it, and the customer decides again.
      const q = r.quote as Quote | undefined;
      return setRes({ sig, at: nonce, preview: q ? { ...preview, quote: q } : preview, err: { message: r.error, code: r.code } });
    }
    const e = r.export as { id: string; records: number; credits: number };
    setOpen(false);
    const what = `Export of ${n(e.records)} ${e.records === 1 ? "record" : "records"} confirmed${e.credits ? ` for ${n(e.credits)} ${e.credits === 1 ? "credit" : "credits"}` : ""}.`;
    onDone?.();
    if (where === "sheets") {
      toast({ title: `${what} Sending it to Google Sheets.`, body: "Follow its progress on the Exports page." });
      router.push("/app/exports");
      return;
    }
    toast({ title: `${what} Your download has started.`, body: "Download it again for free from Exports for 7 days." });
    router.refresh(); // balance and history
    window.location.assign(downloadUrl(e.id, where === "xlsx" ? "xlsx" : "csv"));
  }

  const q = preview?.quote;
  const sheetsReady = where !== "sheets" || (sheets?.available && sheets.connection.connected && (mode === "new_spreadsheet" || (!!picked && (mode === "new_sheet" || !!existingSheet) && (mode !== "replace" || confirmReplace))));
  const allLabel = total ? `All ${total.approximate ? "about " : ""}${n(total.value)} matching records` : "All matching records";
  return (
    <>
      {toolbar ? (
        <button
          type="button"
          className={toolClass}
          aria-haspopup="dialog"
          onClick={() => {
            setOpen(true);
            setNonce((x) => x + 1);
          }}
        >
          <Icon icon={Download} className="h-4 w-4 text-[#4a524e]" />
          {label}
          <Icon icon={ChevronDown} className="h-4 w-4 text-[#4a524e]" />
        </button>
      ) : (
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
      )}
      <ConfirmDialog
        open={open}
        title="Export"
        confirmLabel={q && q.total > 0 ? "Confirm and use credits" : where === "sheets" ? "Export to Google Sheets" : where === "xlsx" ? "Export Excel file" : "Export CSV"}
        tone="primary"
        busy={busy}
        confirmDisabled={!q || !q.enough || !sheetsReady}
        onCancel={() => setOpen(false)}
        onConfirm={confirm}
      >
        <div className="space-y-4 text-sm">
          {!listId && search !== undefined && (
            <fieldset className="space-y-2">
              <legend className="font-medium">Records</legend>
              <Choice type="radio" name={`${id}-scope`} label={hasRefs ? `Selected records (${n(refs!.length)})` : "Selected records"} disabled={!hasRefs} checked={scope === "selected"} onChange={() => setScope("selected")} />
              <Choice type="radio" name={`${id}-scope`} label="A number of matching records" description="The first records matching your current filters, in name order (A to Z)." checked={scope === "first"} onChange={() => setScope("first")} />
              {scope === "first" && (
                <div className="ms-7 flex items-center gap-2">
                  <label htmlFor={`${id}-take`} className="text-[13px] text-muted">
                    How many
                  </label>
                  <input
                    id={`${id}-take`}
                    inputMode="numeric"
                    value={takeDraft}
                    onChange={(e) => setTakeDraft(e.target.value)}
                    onBlur={applyTake}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        applyTake();
                      }
                    }}
                    className="h-9 w-28 rounded-md border border-line-strong bg-white px-2.5 text-sm tabular-nums focus:outline-2 focus:outline-forest"
                  />
                  <span className="text-[13px] text-muted">records</span>
                </div>
              )}
              <Choice type="radio" name={`${id}-scope`} label={allLabel} description="Every record matching your current filters, not just this page." checked={scope === "all"} onChange={() => setScope("all")} />
            </fieldset>
          )}
          {kind !== "businesses" ? (
            <fieldset className="space-y-2">
              <legend className="font-medium">Contact details to include</legend>
              {(["email", "phone"] as const).map((f) => (
                <Choice key={f} label={FIELD_LABEL[kind][f]} checked={fields.includes(f)} onChange={(e) => setFields((x) => (e.target.checked ? [...x, f] : x.filter((y) => y !== f)))} />
              ))}
              <p className="text-xs text-muted">{ALWAYS[kind]}</p>
            </fieldset>
          ) : (
            <p className="text-muted">{ALWAYS.businesses}</p>
          )}
          <fieldset className="space-y-2">
            <legend className="font-medium">Export to</legend>
            <Choice type="radio" name={`${id}-where`} label="Excel file (.xlsx)" description="Formatted and ready to read: header row, filters, sized columns. Download again free for 7 days, as Excel or CSV." checked={where === "xlsx"} onChange={() => setWhere("xlsx")} />
            <Choice type="radio" name={`${id}-where`} label="CSV file" description="Plain data for CRMs and imports. Download again free for 7 days." checked={where === "csv"} onChange={() => setWhere("csv")} />
            <Choice
              type="radio"
              name={`${id}-where`}
              label="Google Sheets"
              description={sheets && !sheets.available ? (sheets.reason ?? "Not available.") : sheets?.connection.connected ? `Your Google account: ${sheets.connection.email ?? "connected"}` : "Sends it to your own Google Drive."}
              disabled={!!sheets && !sheets.available}
              checked={where === "sheets"}
              onChange={() => setWhere("sheets")}
            />
          </fieldset>
          {where === "sheets" && sheets?.available && !sheets.connection.connected && (
            <Notice tone="info">
              {sheets.connection.problem === "reconnect" ? "Your Google access expired." : "Connect your Google account first."}{" "}
              <Button size="sm" variant="secondary" onClick={() => (remember(), postTo("/api/integrations/google-sheets/connect", workspaceId))}>
                {sheets.connection.problem === "reconnect" ? "Reconnect Google Sheets" : "Connect Google Sheets"}
              </Button>
            </Notice>
          )}
          {where === "sheets" && sheets?.available && sheets.connection.connected && (
            <fieldset className="space-y-2">
              <legend className="font-medium">Spreadsheet</legend>
              <Choice type="radio" name={`${id}-mode`} label="A new spreadsheet" checked={mode === "new_spreadsheet"} onChange={() => setMode("new_spreadsheet")} />
              <Choice
                type="radio"
                name={`${id}-mode`}
                label={picked ? `Existing: ${picked.title}` : "An existing spreadsheet"}
                checked={mode !== "new_spreadsheet"}
                onChange={() => (picked ? setMode("new_sheet") : (remember(), postTo("/api/integrations/google-sheets/pick", workspaceId)))}
              />
              {mode !== "new_spreadsheet" && picked && (
                <div className="ml-6 space-y-2">
                  <Choice type="radio" name={`${id}-sheet`} label="Add a new sheet" checked={mode === "new_sheet"} onChange={() => setMode("new_sheet")} />
                  {mode === "new_sheet" && (
                    <Field label="Sheet name" hint="Leave empty for a name with today's date.">
                      <Input value={sheetName} maxLength={100} onChange={(e) => setSheetName(e.target.value)} />
                    </Field>
                  )}
                  <Choice type="radio" name={`${id}-sheet`} label="Add below the rows of a sheet" checked={mode === "append"} disabled={!picked.sheets.length} onChange={() => setMode("append")} />
                  <Choice type="radio" name={`${id}-sheet`} label="Replace a sheet's contents" checked={mode === "replace"} disabled={!picked.sheets.length} onChange={() => (setConfirmReplace(false), setMode("replace"))} />
                  {(mode === "append" || mode === "replace") && (
                    <Field label="Sheet">
                      <Select value={existingSheet} onChange={(e) => setExistingSheet(e.target.value)}>
                        {picked.sheets.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  )}
                  {mode === "replace" && <Choice label={`Delete everything on “${existingSheet}” and replace it with this export`} checked={confirmReplace} onChange={(e) => setConfirmReplace(e.target.checked)} />}
                  <Button size="sm" variant="quiet" onClick={() => (remember(), postTo("/api/integrations/google-sheets/pick", workspaceId))}>
                    Choose a different spreadsheet
                  </Button>
                </div>
              )}
            </fieldset>
          )}
          {!preview && !err && <p className="text-muted">Calculating…</p>}
          {err && <Notice tone={err.code === "quote_changed" ? "info" : err.code ? "warn" : "error"}>{err.code === "quote_changed" ? "The cost changed since you reviewed it. Nothing was charged. The new cost is below: confirm again if it's still right." : err.message}</Notice>}
          {q && preview && (
            <CreditQuote
              quote={q}
              records={[
                ["Records", preview.included],
                ["Not available (left out)", preview.excluded],
              ]}
              note={
                where === "sheets"
                  ? "Unlocked details stay available to your workspace. If Google Sheets fails, retry or download the same export as CSV from Exports at no cost for 7 days."
                  : "Unlocked details stay available to your workspace. If the download stops, download it again from Exports at no cost for 7 days."
              }
            />
          )}
        </div>
      </ConfirmDialog>
    </>
  );
}
