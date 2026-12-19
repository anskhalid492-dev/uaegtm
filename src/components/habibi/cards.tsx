"use client";

// Habibi's answer cards (C-79). Every number and fact in them comes from the server's tools (UAEGTM's
// own data, under the customer's permissions), never from the AI model. Buttons only apply filters,
// send a follow-up, or — after the customer confirms — call the existing list actions.
import { ArrowUpRight, Check, CircleAlert, CircleCheck, CircleMinus, Download, ListChecks } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, cx, Icon } from "@/components/ui";
import type { Card, Row } from "@/lib/habibi/tools";
import type { Count } from "@/lib/search/types";

type Product = "people" | "companies" | "local";
export type CardActions = {
  workspaceId: string;
  /** Apply a filter state to the embedded search (always the customer's click). */
  apply: (product: Product, params: string, note: string) => void;
  /** Send a follow-up message (e.g. picking one of several matches). */
  send: (message: string) => void;
  busy: boolean;
};

const n = (x: number) => x.toLocaleString("en-US");
const countText = (c: Count) => `${c.kind === "at_least" ? "at least " : c.kind === "estimate" ? "about " : ""}${n(c.value)}`;
const box = "rounded-xl border border-line bg-white p-4 text-sm shadow-[0_1px_2px_rgb(23_23_23/0.04)]";
const PAGE: Record<Product, string> = { people: "/app/people", companies: "/app/companies", local: "/app/search" };

function Bars({ rows, total }: { rows: Row[]; total: number }) {
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5">
          <span className="truncate" title={r.label}>
            {r.label}
          </span>
          <span className="tabular-nums text-muted">{n(r.count)}</span>
          <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface">
            <span className="block h-full rounded-full bg-brand-green/70" style={{ width: `${total ? Math.max(2, Math.round((r.count / total) * 100)) : 0}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Confirm({ card, a }: { card: Extract<Card, { kind: "confirm" }>; a: CardActions }) {
  const [state, setState] = useState<"ask" | "busy" | "done" | "cancelled" | { error: string }>("ask");
  if (state === "done")
    return (
      <p className="flex items-center gap-2 font-medium text-brand-green-hover">
        <Icon icon={CircleCheck} /> {card.done}
      </p>
    );
  if (state === "cancelled") return <p className="text-muted">Cancelled. Nothing was changed.</p>;
  return (
    <div className={box}>
      <p className="font-medium">{card.summary}</p>
      {typeof state === "object" && <p role="alert" className="mt-2 text-danger">{state.error}</p>}
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          busy={state === "busy"}
          onClick={async () => {
            setState("busy");
            const r = await act({ ...card.request, workspaceId: a.workspaceId });
            setState(r.ok ? "done" : { error: r.error });
          }}
        >
          {card.confirmLabel}
        </Button>
        <Button size="sm" variant="secondary" disabled={state === "busy"} onClick={() => setState("cancelled")}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function HabibiCard({ card, a }: { card: Card; a: CardActions }) {
  switch (card.kind) {
    case "applied":
      return (
        <div role="group" className={box} aria-label="Applied filters">
          <p className="mb-2 flex flex-wrap items-baseline justify-between gap-2 font-semibold">
            Applied to {card.product === "local" ? "Local businesses" : card.product === "people" ? "People" : "Companies"}
            {card.total && <span className="text-xs font-medium text-muted">{countText(card.total)} matches</span>}
          </p>
          {card.items.length ? (
            <dl className="flex flex-wrap gap-1.5">
              {card.items.map((i) => (
                <div key={i.label + i.value} className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-green-tint px-2.5 py-1 text-xs">
                  <dt className="font-medium text-[#0b5d2e]">{i.label}:</dt>
                  <dd className="truncate">{i.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-muted">No filters: everything is shown.</p>
          )}
        </div>
      );
    case "suggestions":
      return (
        <div role="group" aria-label="Suggested filters">
          <p className="mb-1.5 text-xs font-medium text-muted">Narrow it down? Nothing changes until you pick one.</p>
          <div className="flex flex-wrap gap-2">
            {card.items.map((s) => (
              <button key={s.label} type="button" disabled={a.busy} onClick={() => a.apply(card.product, s.params, `Added: ${s.label}.`)} className="rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold hover:border-brand-green hover:text-brand-green-hover disabled:opacity-60">
                + {s.label}
              </button>
            ))}
          </div>
        </div>
      );
    case "options":
      return (
        <div role="group" aria-label={card.title}>
          <p className="mb-1.5 text-xs font-medium text-muted">{card.title}</p>
          <div className="flex flex-wrap gap-2">
            {card.items.map((o) => (
              <button key={o.label} type="button" disabled={a.busy} onClick={() => a.send(o.message)} className="rounded-lg border border-line-strong bg-white px-3 py-1.5 text-left text-xs font-medium hover:border-brand-green disabled:opacity-60">
                {o.label}
              </button>
            ))}
          </div>
        </div>
      );
    case "lookalike":
      return (
        <div className={box}>
          <p className="mb-2 font-semibold">
            Similar to{" "}
            <Link className="text-brand-green hover:underline" href={card.company.href}>
              {card.company.name}
            </Link>
          </p>
          <ul className="space-y-1">
            {card.exact.map((x) => (
              <li key={x} className="flex gap-2">
                <Icon icon={Check} className="mt-0.5 text-brand-green" /> <span><span className="font-medium">Exact:</span> {x}</span>
              </li>
            ))}
            {card.approximate.map((x) => (
              <li key={x} className="flex gap-2">
                <Icon icon={CircleMinus} className="mt-0.5 text-[#9a6b00]" /> <span><span className="font-medium">Approximate:</span> {x}</span>
              </li>
            ))}
            {card.missing.map((x) => (
              <li key={x} className="flex gap-2 text-muted">
                <Icon icon={CircleAlert} className="mt-0.5" /> Not on its record, not used: {x}
              </li>
            ))}
          </ul>
        </div>
      );
    case "research":
      return (
        <div className={box}>
          <p className="mb-3 flex items-center justify-between gap-2 font-semibold">
            {card.company.name}
            <Link className="inline-flex items-center gap-1 text-xs font-medium text-brand-green hover:underline" href={card.company.href}>
              Open profile <Icon icon={ArrowUpRight} />
            </Link>
          </p>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {card.company.facts.map((f) => (
              <div key={f.label} className="flex justify-between gap-3 border-b border-line pb-1.5">
                <dt className="text-muted">{f.label}</dt>
                <dd className="text-right font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
          {card.company.onFile.length > 0 && <p className="mt-3 text-xs text-muted">On file (values hidden until revealed): {card.company.onFile.join(", ")}.</p>}
          {card.missing.length > 0 && <p className="mt-1 text-xs text-muted">Not on file: {card.missing.join(", ")}.</p>}
        </div>
      );
    case "analysis":
      return (
        <div className={box}>
          <p className="mb-1 flex items-center justify-between gap-2 font-semibold">
            {card.list.name}
            <Link className="inline-flex items-center gap-1 text-xs font-medium text-brand-green hover:underline" href={card.list.href}>
              Open list <Icon icon={ArrowUpRight} />
            </Link>
          </p>
          <p className="mb-3 text-xs text-muted">
            {n(card.total)} records{card.total !== card.found ? ` · ${n(card.total - card.found)} no longer available` : ""}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {card.sections.map((s) => (
              <section key={s.title}>
                <h4 className="mb-1.5 text-xs font-semibold text-muted">{s.title}</h4>
                <Bars rows={s.rows} total={card.found} />
              </section>
            ))}
            <section>
              <h4 className="mb-1.5 text-xs font-semibold text-muted">Data completeness</h4>
              <table className="w-full text-xs">
                <caption className="sr-only">Data completeness</caption>
                <thead>
                  <tr className="text-left text-muted">
                    <th className="pb-1 font-medium">Field</th>
                    <th className="pb-1 text-right font-medium">Has it</th>
                    <th className="pb-1 text-right font-medium">Missing</th>
                  </tr>
                </thead>
                <tbody>
                  {card.completeness.map((c) => (
                    <tr key={c.label} className="border-t border-line">
                      <td className="py-1">{c.label}</td>
                      <td className="py-1 text-right tabular-nums">{n(c.have)}</td>
                      <td className={cx("py-1 text-right tabular-nums", c.missing > 0 && "font-medium text-[#9a6b00]")}>{n(c.missing)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
          {card.duplicates && <p className="mt-3 text-xs text-muted">{card.duplicates}</p>}
        </div>
      );
    case "compare":
      return (
        <div className={box}>
          <div className="grid gap-4 sm:grid-cols-2">
            {(["a", "b"] as const).map((k) => {
              const seg = card[k];
              return (
                <div role="group" key={k} aria-label={`Segment ${k.toUpperCase()}`} className="min-w-0">
                  <p className="text-xs font-semibold text-muted">Segment {k.toUpperCase()}</p>
                  <p className="mb-1 truncate font-medium" title={seg.label}>
                    {seg.label}
                  </p>
                  <p className="mb-2 text-lg font-semibold tabular-nums">{countText(seg.total)}</p>
                  {seg.sections.slice(0, 2).map((s) => (
                    <div key={s.title} className="mb-2">
                      <h4 className="mb-1 text-xs font-semibold text-muted">{s.title}</h4>
                      <Bars rows={s.rows.slice(0, 4)} total={seg.total.value} />
                    </div>
                  ))}
                  <Button size="sm" variant="secondary" disabled={a.busy} onClick={() => a.apply(card.product, seg.params, `Showing segment ${k.toUpperCase()}.`)}>
                    Show segment {k.toUpperCase()}
                  </Button>
                </div>
              );
            })}
          </div>
          <p className="mt-3 border-t border-line pt-2 text-xs">
            <span className="font-semibold">Overlap:</span> {card.overlap.count ? `${countText(card.overlap.count)} · ` : ""}
            {card.overlap.note}
          </p>
        </div>
      );
    case "confirm":
      return <Confirm card={card} a={a} />;
    case "gaps":
      return (
        <div className={box}>
          {card.missing.length > 0 && (
            <ul className="mb-3 flex flex-wrap gap-2">
              {card.missing.map((m) => (
                <li key={m.label} className="rounded-full bg-[#fff4d6] px-2.5 py-1 text-xs font-medium text-[#6b4a00]">
                  {m.label}: {countText(m.count)}
                </li>
              ))}
            </ul>
          )}
          <table className="w-full text-xs">
            <caption className="sr-only">Fields and whether you can filter by them</caption>
            <thead>
              <tr className="text-left text-muted">
                <th className="pb-1 font-medium">Field</th>
                <th className="pb-1 font-medium">Status</th>
                <th className="pb-1 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {card.rows.map((r) => (
                <tr key={r.field} className="border-t border-line align-top">
                  <td className="py-1.5 pr-2 font-medium">{r.field}</td>
                  <td className="whitespace-nowrap py-1.5 pr-2">{{ filter: "Filterable", stored: "Shown, not filterable", claim: "Source claim only", none: "Not available" }[r.status]}</td>
                  <td className="py-1.5 text-muted">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "export":
      return (
        <div className={box}>
          <p className="mb-2 flex items-center gap-2 font-semibold">
            <Icon icon={Download} className="text-brand-green" /> Export plan (nothing exported yet)
          </p>
          <p className="text-xs text-muted">Columns: {card.columns.join(", ")}. Optional, with credits: {card.paidFields.join(", ")}.</p>
          <ol className="mt-2 list-decimal space-y-1 ps-5">
            {card.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {card.link && (
            <Link className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand-green hover:underline" href={card.link.href}>
              {card.link.label} <Icon icon={ArrowUpRight} />
            </Link>
          )}
        </div>
      );
    case "lists":
      return (
        <ul className={cx(box, "divide-y divide-line p-0")} aria-label="Your lists">
          {card.items.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface">
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <Icon icon={ListChecks} className="text-brand-green" />
                  <span className="truncate">{l.name}</span>
                </span>
                <span className="shrink-0 text-xs text-muted">
                  {n(l.count)} {l.kind === "businesses" ? "businesses" : l.kind}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      );
    case "link":
      return (
        <Link href={card.href} className={cx(box, "flex items-center justify-between gap-3 font-semibold text-brand-green hover:bg-surface")}>
          {card.label}
          <Icon icon={ArrowUpRight} />
        </Link>
      );
  }
}

export { PAGE as HABIBI_PAGES };
