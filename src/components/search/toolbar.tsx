"use client";

// Search toolbar controls (C-75, founder-approved preview 2026-12-18). Each one maps to a feature that
// already exists on the server; nothing here adds data or permissions:
// - Saved searches / Save search: saved_search.list / saved_search.create through /api/app/actions
//   (private by default, shared ones visible to the workspace; the server checks every call);
// - Research with Habibi: /api/app/habibi, which only returns a filter state for this page;
// - Sort: the allowlisted orders in src/lib/search/sorts.ts (bounded ones need ≤ 5,000 results);
// - Page size and Columns: display preferences only.

import { Bookmark, BookmarkPlus, Columns3, Lock, Send, Sparkles, UsersRound } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { act } from "@/components/app/act";
import { Button, Choice, cx, Dialog, Field, Icon, Input, Notice, Spinner, useToast } from "@/components/ui";
import { BOUNDED_SORT_MAX, SORTS } from "@/lib/search/sorts";
import { PAGE_SIZES } from "@/lib/search/url-state";

export type SearchProduct = "people" | "companies" | "local";
const toolBase = "inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none";
/** A toolbar button: white with a soft lift, mint on hover. */
export const toolClass = `${toolBase} border-line bg-white text-ink shadow-[0_1px_2px_rgb(16_40_28/0.06)] hover:border-mint-line hover:bg-mint`;
/** The solid forest-green look for the toolbar's main action (Habibi) and an open filter panel. */
export const toolPrimary = `${toolBase} border-forest bg-forest text-white shadow-[0_6px_16px_-10px_rgb(11_107_58/0.9)] hover:border-forest-hover hover:bg-forest-hover`;

/** A button with a panel under it. Esc or a click outside closes it; focus returns to the button on Esc. */
function Popover({ label, button, primary = false, panelClass, children, align = "start", onOpen }: { label: string; button: React.ReactNode; primary?: boolean; panelClass?: string; children: (close: () => void) => React.ReactNode; align?: "start" | "end"; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={root} className="relative">
      <button ref={btn} type="button" aria-expanded={open} aria-controls={id} onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }} className={primary ? toolPrimary : toolClass}>
        {button}
      </button>
      {open && (
        <div id={id} role="region" aria-label={label} className={cx("absolute top-full z-30 mt-1.5 rounded-xl border border-line bg-white p-2 text-sm shadow-[0_18px_40px_-20px_rgb(23_23_23/0.45)]", align === "end" ? "end-0" : "start-0", panelClass)}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

type Saved = { id: string; name: string; visibility: "private" | "workspace"; params: string; sort: string | null; mine: boolean };

export function SavedSearchesMenu({ workspaceId, product, onApply }: { workspaceId: string; product: SearchProduct; onApply: (params: string, sort: string | null) => void }) {
  const [state, setState] = useState<{ loading: boolean; error: string | null; items: Saved[] }>({ loading: false, error: null, items: [] });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    const r = await act({ action: "saved_search.list", workspaceId, product });
    setState(r.ok ? { loading: false, error: null, items: (r.searches as Saved[]) ?? [] } : { loading: false, error: r.error, items: [] });
  }, [workspaceId, product]);
  return (
    <Popover
      label="Saved searches"
      panelClass="w-72"
      onOpen={() => void load()}
      button={
        <>
          <Icon icon={Bookmark} className="h-4 w-4 text-[#4a524e]" />
          <span className="max-sm:sr-only">Saved searches</span>
        </>
      }
    >
      {(close) => (
        <div>
          <p className="px-2 pb-1.5 pt-1 text-xs font-semibold text-muted">Saved searches</p>
          {state.loading ? (
            <p className="flex items-center gap-2 px-2 py-2 text-muted">
              <Spinner /> Loading…
            </p>
          ) : state.error ? (
            <p className="px-2 py-2 text-danger">{state.error}</p>
          ) : state.items.length === 0 ? (
            <p className="px-2 py-2 text-muted">No saved searches yet. Set filters, then use Save search.</p>
          ) : (
            <ul className="max-h-72 overflow-y-auto">
              {state.items.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      onApply(s.params, s.sort);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-start hover:bg-surface"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted">
                      <Icon icon={s.visibility === "workspace" ? UsersRound : Lock} className="h-3.5 w-3.5" />
                      {s.visibility === "workspace" ? "Shared" : "Only you"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Popover>
  );
}

export function SaveSearchButton({ workspaceId, product, params, sort }: { workspaceId: string; product: SearchProduct; params: string; sort: string | undefined }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setErr(null);
    const r = await act({ action: "saved_search.create", workspaceId, product, name, params, ...(sort ? { sort } : {}), visibility: shared ? "workspace" : "private" });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setOpen(false);
    toast({ title: `Saved "${name.trim()}"`, body: "It's in Saved lists, under Lists." });
  };
  return (
    <>
      <button type="button" className={toolClass} onClick={() => (setName(""), setShared(false), setErr(null), setOpen(true))}>
        <Icon icon={BookmarkPlus} className="h-4 w-4 text-[#4a524e]" />
        <span className="max-sm:sr-only">Save search</span>
      </button>
      <Dialog
        open={open}
        title="Save search"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button busy={busy} disabled={!name.trim()} onClick={() => void save()}>
              Save search
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">Saves these filters{sort ? " and sort order" : ""}, not the results: the search runs again whenever you open it.</p>
          <Field label="Name">
            <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. CEOs in Dubai" />
          </Field>
          <Choice label="Share with my workspace" description="Off: only you can see it." checked={shared} onChange={(e) => setShared(e.target.checked)} />
          {err && <Notice tone="error">{err}</Notice>}
        </div>
      </Dialog>
    </>
  );
}

/** One request to Habibi for this page: the answer becomes this page's filters. Nothing else changes. */
export function HabibiResearch({ workspaceId, product, params, onApply }: { workspaceId: string; product: SearchProduct; params: string; onApply: (product: SearchProduct, params: string) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ text: string; error?: boolean } | null>(null);
  const send = async (close: () => void) => {
    const message = text.replace(/\s+/g, " ").trim();
    if (!message || busy) return;
    setBusy(true);
    setReply(null);
    try {
      const res = await fetch("/api/app/habibi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workspaceId, message, product, params, turns: [] }) });
      const d = (await res.json().catch(() => ({}))) as { action?: string; product?: SearchProduct; reply?: string; params?: string; message?: string };
      if (!res.ok || !d.product) setReply({ text: d.message ?? "Habibi couldn't answer just now. Try again, or use the filters.", error: true });
      else if (d.action === "search") {
        setText("");
        close();
        onApply(d.product, d.params ?? "");
      } else setReply({ text: d.reply ?? "" });
    } catch {
      setReply({ text: "Couldn't reach Habibi. Check your connection and try again.", error: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Popover
      label="Research with Habibi"
      primary
      panelClass="w-[min(26rem,calc(100vw-2rem))] border-[#8cc5a3] p-3"
      button={
        <>
          <Icon icon={Sparkles} className="h-4 w-4" />
          <span className="max-sm:sr-only">Research with Habibi</span>
        </>
      }
    >
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(close);
          }}
        >
          <div className="flex items-center gap-2 rounded-lg border border-line-strong py-1 ps-3 pe-1 focus-within:border-brand-green">
            <Icon icon={Sparkles} className="h-4 w-4 shrink-0 text-brand-green" />
            <label htmlFor="habibi-research" className="sr-only">
              Message Habibi
            </label>
            <input id="habibi-research" autoFocus value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="e.g. only Abu Dhabi, or add directors" className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
            <button type="submit" aria-label="Send" disabled={busy || !text.trim()} className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-green text-white disabled:opacity-60">
              {busy ? <Spinner /> : <Icon icon={Send} className="h-4 w-4" />}
            </button>
          </div>
          {reply && <p className={cx("mt-2 text-sm", reply.error ? "text-danger" : "text-ink")}>{reply.text}</p>}
        </form>
      )}
    </Popover>
  );
}

/** `hide`: orders that don't apply right now (e.g. "Best match" without keywords), unless already chosen. */
export function SortSelect({ product, value, onChange, hide = [] }: { product: SearchProduct; value: string | undefined; onChange: (v: string) => void; hide?: string[] }) {
  const id = useId();
  const sorts = SORTS[product].filter((x) => x.id === value || !hide.includes(x.id));
  if (sorts.length === 1)
    return (
      <span className="inline-flex h-9 items-center px-1 text-[13px] text-muted" title="The search service returns results in name order.">
        Sorted by name A–Z
      </span>
    );
  return (
    <>
      <label htmlFor={id} className="sr-only">
        Sort results
      </label>
      <select id={id} value={value ?? sorts[0].id} onChange={(e) => onChange(e.target.value)} className={cx(toolClass, "w-44 max-w-full truncate pe-7 max-sm:w-auto max-sm:flex-1")}>
        {sorts.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
            {s.kind === "bounded" ? ` (up to ${BOUNDED_SORT_MAX.toLocaleString("en-US")})` : ""}
          </option>
        ))}
      </select>
    </>
  );
}

export function PerPageSelect({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-muted max-sm:hidden">
      <label htmlFor={id}>Rows per page</label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-8 rounded-md border border-line-strong bg-white px-2 text-[13px] text-ink">
        {PAGE_SIZES.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </span>
  );
}

// ---------- column preferences (this browser only) ----------
const prefKey = (product: SearchProduct) => `uaegtm.search.columns.${product}`;
const colListeners = new Set<() => void>();
const readCols = (product: SearchProduct): string | null => {
  try {
    return window.localStorage.getItem(prefKey(product));
  } catch {
    return null;
  }
};

/** Which optional columns are shown. Starts from the defaults; a saved choice applies after the first render. */
export function useColumns(product: SearchProduct, defaults: string[]) {
  const subscribe = (l: () => void) => {
    colListeners.add(l);
    return () => colListeners.delete(l);
  };
  const raw = useSyncExternalStore(subscribe, () => readCols(product), () => null);
  let shown = defaults;
  if (raw) {
    try {
      const v = JSON.parse(raw) as unknown;
      if (Array.isArray(v) && v.every((x) => typeof x === "string")) shown = v as string[];
    } catch {
      /* default columns */
    }
  }
  const set = (next: string[]) => {
    try {
      window.localStorage.setItem(prefKey(product), JSON.stringify(next));
    } catch {
      /* preference only */
    }
    colListeners.forEach((l) => l());
  };
  return [new Set(shown), set] as const;
}

export function ColumnsMenu({ options, shown, onChange }: { options: { key: string; label: string }[]; shown: Set<string>; onChange: (next: string[]) => void }) {
  return (
    <Popover
      label="Columns"
      align="end"
      panelClass="w-60"
      button={
        <>
          <Icon icon={Columns3} className="h-4 w-4 text-[#4a524e]" />
          <span className="max-sm:sr-only">Columns</span>
        </>
      }
    >
      {() => (
        <fieldset>
          <legend className="px-2 pb-1.5 pt-1 text-xs font-semibold text-muted">Show columns</legend>
          {options.map((o) => (
            <label key={o.key} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-surface">
              <input
                type="checkbox"
                className="size-4 accent-brand-green"
                checked={shown.has(o.key)}
                onChange={(e) => onChange(e.target.checked ? [...shown, o.key] : [...shown].filter((k) => k !== o.key))}
              />
              {o.label}
            </label>
          ))}
        </fieldset>
      )}
    </Popover>
  );
}
