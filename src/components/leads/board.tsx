"use client";

// Lead pipeline (P-22): six columns, one per status. Cards move by drag and drop on wide screens, or with
// each card's "Move to" menu everywhere (keyboard, screen readers, phones). Phones show one status at a
// time. Filters live in the URL, so a filtered board can be bookmarked; the server applies them.
// Every change goes through POST /api/app/actions with the version the card showed: a lead someone else
// changed in the meantime is reloaded instead of overwritten.

import { CalendarClock, GripVertical, Search, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { act } from "@/components/app/act";
import { initialOf } from "@/components/search/cells";
import { cx, Icon, Menu, Select, useToast } from "@/components/ui";
import { isOverdue, STATUS_LABELS, STATUS_TONES, STATUSES, type LeadStatus } from "@/lib/leads/shared";
import { LeadDrawer } from "./drawer";

export type BoardLead = {
  id: string;
  ref: string;
  status: LeadStatus;
  ownerId: string | null;
  followUpOn: string | null;
  version: number;
  notes: number;
  name: string | null;
  detail: string | null;
  href: string | null;
  kind: "people" | "companies" | "businesses";
};
export type Mate = { id: string; name: string };

const KIND_LABEL = { people: "Person", companies: "Company", businesses: "Local business" } as const;
const FILTER = "h-10 rounded-xl border-line bg-white shadow-[0_1px_2px_rgb(16_40_28/0.05)]";

export function formatDay(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function StatusPill({ status }: { status: LeadStatus }) {
  const t = STATUS_TONES[status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold" style={{ background: t.bg, color: t.fg }}>
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: t.dot }} />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function FollowUp({ day, status, today }: { day: string | null; status: LeadStatus; today: string }) {
  if (!day) return null;
  const late = isOverdue(day, status, today);
  return (
    <span className={cx("inline-flex items-center gap-1 text-[12.5px]", late ? "font-semibold text-danger" : day === today ? "font-semibold text-[#8a4b00]" : "text-[#4a524e]")}>
      <Icon icon={CalendarClock} className="h-3.5 w-3.5" />
      {late ? "Overdue · " : day === today ? "Today · " : ""}
      {formatDay(day)}
    </span>
  );
}

export function Board({ workspaceId, initial, mates, lists, today, truncated }: { workspaceId: string; initial: BoardLead[]; mates: Mate[]; lists: { id: string; name: string }[]; today: string; truncated: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { toast } = useToast();
  const [leads, setLeads] = useState(initial);
  const [seenInitial, setSeenInitial] = useState(initial);
  if (seenInitial !== initial) {
    // New server data (filters changed or a refresh): start from it.
    setSeenInitial(initial);
    setLeads(initial);
  }
  const [query, setQuery] = useState("");
  const [mobileTab, setMobileTab] = useState<LeadStatus>("new");
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<LeadStatus | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const names = useMemo(() => new Map(mates.map((m) => [m.id, m.name])), [mates]);

  const shown = leads.filter((l) => !query.trim() || (l.name ?? "").toLowerCase().includes(query.trim().toLowerCase()) || (l.detail ?? "").toLowerCase().includes(query.trim().toLowerCase()));
  const byStatus = (s: LeadStatus) => shown.filter((l) => l.status === s);
  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`${pathname}${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  async function move(id: string, to: LeadStatus) {
    const l = leads.find((x) => x.id === id);
    if (!l || l.status === to) return;
    setLeads((xs) => xs.map((x) => (x.id === id ? { ...x, status: to } : x)));
    const r = await act({ action: "lead.update", workspaceId, leadIds: [id], status: to, versions: { [id]: l.version } });
    if (!r.ok) {
      setLeads((xs) => xs.map((x) => (x.id === id ? l : x)));
      toast({ title: r.error, tone: "info" });
      router.refresh();
      return;
    }
    const fresh = (r.leads as { id: string; version: number }[] | undefined)?.find((x) => x.id === id);
    setLeads((xs) => xs.map((x) => (x.id === id ? { ...x, version: fresh?.version ?? x.version + 1 } : x)));
    toast({ title: `Moved ${l.name ?? "lead"} to ${STATUS_LABELS[to]}` });
  }

  const card = (l: BoardLead) => (
    <li
      key={l.id}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", l.id);
        e.dataTransfer.effectAllowed = "move";
        setDragging(l.id);
      }}
      onDragEnd={() => (setDragging(null), setOver(null))}
      className={cx("group rounded-xl border border-line bg-white p-3 shadow-[0_1px_2px_rgb(16_40_28/0.05)] transition-shadow hover:shadow-[0_6px_16px_-10px_rgb(16_40_28/0.35)] motion-reduce:transition-none", dragging === l.id && "opacity-50")}
    >
      <div className="flex items-start gap-2">
        <Icon icon={GripVertical} className="mt-0.5 hidden h-4 w-4 shrink-0 cursor-grab text-[#a3aba7] lg:block" />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => setOpen(l.id)} className="block max-w-full truncate text-start text-[14px] font-semibold text-ink hover:underline" title={l.name ?? undefined}>
            {l.name ?? <span className="font-medium text-muted">No longer available</span>}
          </button>
          <p className="truncate text-[12.5px] text-muted" title={l.detail ?? undefined}>
            {l.detail ?? KIND_LABEL[l.kind]}
          </p>
        </div>
        <Menu
          label={`Move ${l.name ?? "lead"}`}
          trigger={<span className="px-1 text-[12px] font-semibold">Move</span>}
          buttonClassName="h-7 border border-line bg-white text-[#3c4340] hover:bg-mint"
          items={STATUSES.filter((s) => s !== l.status).map((s) => ({ label: `Move to ${STATUS_LABELS[s]}`, onSelect: () => void move(l.id, s) }))}
        />
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {l.ownerId ? (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] text-[#3c4340]">
            <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-forest text-[10px] font-bold text-white">
              {initialOf(names.get(l.ownerId) ?? "?")}
            </span>
            <span className="truncate">{names.get(l.ownerId) ?? "Former member"}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[12.5px] text-muted">
            <Icon icon={UserRound} className="h-3.5 w-3.5" />
            Unassigned
          </span>
        )}
        <FollowUp day={l.followUpOn} status={l.status} today={today} />
        {l.notes > 0 && <span className="text-[12px] text-muted">{l.notes === 1 ? "1 note" : `${l.notes} notes`}</span>}
      </div>
    </li>
  );

  const column = (s: LeadStatus, mobile = false) => {
    const items = byStatus(s);
    return (
      <section
        key={s}
        aria-label={`${STATUS_LABELS[s]}, ${items.length} ${items.length === 1 ? "lead" : "leads"}`}
        onDragOver={(e) => {
          if (!dragging) return;
          e.preventDefault();
          setOver(s);
        }}
        onDragLeave={() => setOver((o) => (o === s ? null : o))}
        onDrop={(e) => {
          e.preventDefault();
          const id = e.dataTransfer.getData("text/plain");
          setOver(null);
          setDragging(null);
          if (id) void move(id, s);
        }}
        className={cx("flex min-h-40 flex-col rounded-2xl border bg-[#f7faf8] p-2.5 transition-colors motion-reduce:transition-none", over === s ? "border-forest bg-[#ecf6f0]" : "border-line", !mobile && "min-w-[220px]")}
      >
        {!mobile && (
          <h2 className="mb-2.5 flex items-center justify-between px-1">
            <StatusPill status={s} />
            <span className="text-[12.5px] font-semibold tabular-nums text-[#4a524e]">{items.length}</span>
          </h2>
        )}
        {items.length ? <ul className="space-y-2">{items.map(card)}</ul> : <p className="px-2 py-6 text-center text-[12.5px] text-muted">{dragging ? "Drop here" : "No leads"}</p>}
      </section>
    );
  };

  const statusParam = params.get("status") ?? "";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex h-10 min-w-0 flex-[1_1_16rem] items-center gap-2 rounded-xl border border-line bg-white px-3 shadow-[0_1px_2px_rgb(16_40_28/0.05)] focus-within:border-brand-green">
          <Icon icon={Search} className="text-muted" />
          <span className="sr-only">Search leads by name</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search leads by name or company" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden" />
        </label>
        {(
          [
            ["status", "Status", [["", "All statuses"], ...STATUSES.map((s) => [s, STATUS_LABELS[s]])], statusParam],
            ["owner", "Owner", [["", "Anyone"], ["me", "Assigned to me"], ["none", "Unassigned"], ...mates.map((m) => [m.id, m.name])], params.get("owner") ?? ""],
            ["followUp", "Follow-up", [["", "Any follow-up"], ["overdue", "Overdue"], ["today", "Due today"], ["week", "Next 7 days"], ["any", "Has a date"], ["none", "No date"]], params.get("followUp") ?? ""],
            ["list", "List", [["", "All lists"], ...lists.map((l) => [l.id, l.name])], params.get("list") ?? ""],
          ] as [string, string, string[][], string][]
        ).map(([key, label, opts, value]) => (
          <div key={key} className="w-[calc(50%-0.3125rem)] sm:w-44">
            <label className="sr-only" htmlFor={`lead-${key}`}>
              {label}
            </label>
            <Select id={`lead-${key}`} value={value} onChange={(e) => setParam(key, e.target.value)} className={FILTER}>
              {opts.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
        ))}
      </div>
      {truncated && <p className="text-sm text-muted">Showing the 1,000 most recently changed leads. Use the filters to narrow the board.</p>}
      {leads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-white px-6 py-10 text-center">
          <p className="font-semibold">{params.toString() ? "No leads match these filters" : "No leads yet"}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            {params.toString() ? "Try another status, owner, date or list." : "Open a list, select records and choose Track as leads. They start in New."}{" "}
            {!params.toString() && (
              <Link href="/app/lists" className="font-semibold text-brand-green hover:underline">
                Go to Saved lists
              </Link>
            )}
          </p>
        </div>
      ) : (
        <>
          <div className="hidden gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-6" role="region" aria-label="Pipeline" tabIndex={0}>
            {STATUSES.map((s) => column(s))}
          </div>
          <div className="lg:hidden">
            <div role="tablist" aria-label="Status" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
              {STATUSES.map((s) => (
                <button key={s} type="button" role="tab" aria-selected={mobileTab === s} onClick={() => setMobileTab(s)} className={cx("inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-[13.5px] font-semibold", mobileTab === s ? "border-forest bg-forest text-white" : "border-line bg-white text-ink")}>
                  {STATUS_LABELS[s]}
                  <span className={cx("rounded-full px-1.5 text-[11.5px] tabular-nums", mobileTab === s ? "bg-white text-forest" : "bg-[#eef1ef]")}>{byStatus(s).length}</span>
                </button>
              ))}
            </div>
            {column(mobileTab, true)}
          </div>
        </>
      )}
      <LeadDrawer
        key={open ?? "closed"}
        workspaceId={workspaceId}
        leadId={open}
        lead={leads.find((l) => l.id === open) ?? null}
        mates={mates}
        today={today}
        onClose={() => setOpen(null)}
        onChanged={(patch) => {
          if (!open) return;
          if (patch === "removed") setLeads((xs) => xs.filter((x) => x.id !== open));
          else setLeads((xs) => xs.map((x) => (x.id === open ? { ...x, ...patch } : x)));
        }}
      />
    </div>
  );
}
