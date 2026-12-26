"use client";
// Admin → SEO forms: redirects, keywords, overlap reviews, robots.txt rules and the Search Console property.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, ConfirmDialog, Dialog, Field, Input, Notice, Select, StatusBadge, Textarea, useToast } from "@/components/ui";
import { seoPost } from "./post";

function useAct() {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "warn"; text: string } | null>(null);
  const act = async (key: string, body: Record<string, unknown>, ok?: string) => {
    setBusy(key);
    setMsg(null);
    const r = await seoPost(body);
    setBusy(null);
    if (!r.ok) setMsg({ tone: "error", text: r.error });
    else {
      if (typeof r.data.warning === "string") setMsg({ tone: "warn", text: r.data.warning });
      if (ok) toast({ title: ok });
      router.refresh();
    }
    return r.ok;
  };
  return { busy, msg, act };
}
const th = "px-3 py-2";

// ---------------------------------------------------------------- redirects

type Redirect = { id: string; source: string; destination: string; code: number; enabled: boolean; note: string; hits: number; updatedAt: string };
export function RedirectManager({ rows, problems }: { rows: Redirect[]; problems: { source: string; kind: string; hops: string[] }[] }) {
  const { busy, msg, act } = useAct();
  const [edit, setEdit] = useState<Partial<Redirect> | null>(null);
  const [del, setDel] = useState<Redirect | null>(null);
  return (
    <div className="space-y-4">
      {msg && <Notice tone={msg.tone === "warn" ? "warn" : "error"}>{msg.text}</Notice>}
      {problems.length > 0 && <Notice tone="warn" title="Redirect problems">{problems.map((p) => <p key={p.source}>{p.kind === "loop" ? "Loop" : "Chain"}: {p.hops.join(" → ")}</p>)}</Notice>}
      <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">Redirects work on public website addresses only and point to pages on this site. Changes apply within a few seconds.</p><Button onClick={() => setEdit({ source: "", destination: "", code: 301, enabled: true, note: "" })}>New redirect</Button></div>
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Redirects">
        <table className="w-full min-w-[50rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className={th}>From</th><th className={th}>To</th><th className={th}>Type</th><th className={th}>Status</th><th className={th + " text-right"}>Uses</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">No redirects yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="px-3 py-2 font-mono text-xs">{r.source}</td>
                <td className="px-3 py-2 font-mono text-xs">{r.destination}{r.note && <p className="font-sans text-muted">{r.note}</p>}</td>
                <td className="px-3 py-2 text-xs">{r.code}{r.code === 301 || r.code === 308 ? " permanent" : " temporary"}</td>
                <td className="px-3 py-2">{r.enabled ? <StatusBadge tone="ok">On</StatusBadge> : <StatusBadge tone="neutral">Off</StatusBadge>}{problems.some((p) => p.source === r.source) && <StatusBadge tone="warn">Check</StatusBadge>}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.hits}</td>
                <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right">
                  <Button size="sm" variant="quiet" onClick={() => setEdit(r)}>Edit</Button>
                  <Button size="sm" variant="quiet" busy={busy === `e${r.id}`} onClick={() => void act(`e${r.id}`, { op: "redirect.enable", id: r.id, enabled: !r.enabled }, r.enabled ? "Redirect switched off." : "Redirect switched on.")}>{r.enabled ? "Switch off" : "Switch on"}</Button>
                  <Button size="sm" variant="danger" onClick={() => setDel(r)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit redirect" : "New redirect"} size="md" footer={<><Button variant="quiet" onClick={() => setEdit(null)}>Cancel</Button><Button busy={busy === "save"} onClick={() => void act("save", { op: "redirect.save", id: edit?.id, redirect: edit }, "Redirect saved.").then((ok) => ok && setEdit(null))}>Save redirect</Button></>}>
        {edit && (
          <div className="space-y-3">
            <Field label="Old address" hint="A path on this site, such as /old-page."><Input value={edit.source ?? ""} onChange={(e) => setEdit({ ...edit, source: e.target.value })} placeholder="/old-page" /></Field>
            <Field label="New address" hint="A page on this site. Outside addresses aren't allowed."><Input value={edit.destination ?? ""} onChange={(e) => setEdit({ ...edit, destination: e.target.value })} placeholder="/new-page" /></Field>
            <Field label="Type"><Select value={String(edit.code ?? 301)} onChange={(e) => setEdit({ ...edit, code: Number(e.target.value) })}><option value="301">301 permanent (moved for good)</option><option value="308">308 permanent (keeps the request method)</option><option value="302">302 temporary</option><option value="307">307 temporary (keeps the request method)</option></Select></Field>
            <Field label="Note" optional><Input value={edit.note ?? ""} maxLength={300} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
            <Choice label="Switched on" checked={edit.enabled !== false} onChange={(e) => setEdit({ ...edit, enabled: e.target.checked })} />
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={!!del} title="Delete this redirect?" confirmLabel="Delete redirect" busy={busy === "del"} onCancel={() => setDel(null)} onConfirm={() => void act("del", { op: "redirect.delete", id: del?.id }, "Redirect deleted.").then(() => setDel(null))}>
        <p className="text-sm">{del?.source} will stop redirecting. If the old address is linked from other sites, those visitors get a 404. Switching it off keeps it for later.</p>
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------- keywords

type Kw = { id: string; keyword: string; intent: string; targetPath: string | null; role: string; related: string[]; audience: string; status: string; notes: string };
export function KeywordManager({ rows, intents, statuses, pages }: { rows: Kw[]; intents: [string, string][]; statuses: [string, string][]; pages: { path: string; label: string }[] }) {
  const { busy, msg, act } = useAct();
  const [edit, setEdit] = useState<(Partial<Kw> & { relatedText?: string }) | null>(null);
  const [q, setQ] = useState("");
  const shown = rows.filter((r) => !q || r.keyword.includes(q.toLowerCase()) || (r.targetPath ?? "").includes(q));
  const name = (p: string | null) => (p ? (pages.find((x) => x.path === p)?.label ?? p) : "—");
  return (
    <div className="space-y-4">
      {msg && <Notice tone="error">{msg.text}</Notice>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Search keywords" className="w-full max-w-xs"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Button onClick={() => setEdit({ keyword: "", intent: "commercial", targetPath: "", role: "primary", relatedText: "", audience: "", status: "planned", notes: "" })}>Add keyword</Button>
      </div>
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Keywords">
        <table className="w-full min-w-[60rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className={th}>Keyword</th><th className={th}>Intent</th><th className={th}>Target page</th><th className={th}>Role</th><th className={th}>Related pages</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted">{rows.length ? "No keywords match." : "No keywords in the plan yet."}</td></tr>}
            {shown.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="px-3 py-2 font-medium">{r.keyword}{r.audience && <p className="text-xs font-normal text-muted">For: {r.audience}</p>}</td>
                <td className="px-3 py-2 text-xs">{intents.find(([k]) => k === r.intent)?.[1]}</td>
                <td className="px-3 py-2 text-xs">{name(r.targetPath)}<p className="text-muted">{r.targetPath}</p></td>
                <td className="px-3 py-2 text-xs capitalize">{r.role}</td>
                <td className="px-3 py-2 text-xs">{r.related.join(", ") || "—"}</td>
                <td className="px-3 py-2"><StatusBadge tone={r.status === "covered" ? "ok" : r.status === "needs_update" ? "warn" : "neutral"}>{statuses.find(([k]) => k === r.status)?.[1]}</StatusBadge></td>
                <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right"><Button size="sm" variant="quiet" onClick={() => setEdit({ ...r, relatedText: r.related.join("\n") })}>Edit</Button><Button size="sm" variant="quiet" busy={busy === r.id} onClick={() => void act(r.id, { op: "keyword.delete", id: r.id }, "Keyword removed.")}>Remove</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit keyword" : "Add keyword"} size="md" footer={<><Button variant="quiet" onClick={() => setEdit(null)}>Cancel</Button><Button busy={busy === "save"} onClick={() => void act("save", { op: "keyword.save", id: edit?.id, keyword: { ...edit, related: edit?.relatedText } }, "Keyword saved.").then((ok) => ok && setEdit(null))}>Save keyword</Button></>}>
        {edit && (
          <div className="space-y-3">
            <Field label="Keyword"><Input value={edit.keyword ?? ""} maxLength={120} onChange={(e) => setEdit({ ...edit, keyword: e.target.value })} /></Field>
            <Field label="Search intent"><Select value={edit.intent} onChange={(e) => setEdit({ ...edit, intent: e.target.value })}>{intents.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Target page"><Select value={edit.targetPath ?? ""} onChange={(e) => setEdit({ ...edit, targetPath: e.target.value })}><option value="">None yet (a gap to fill)</option>{pages.map((p) => <option key={p.path} value={p.path}>{p.label} ({p.path})</option>)}</Select></Field>
            <Field label="Role"><Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}><option value="primary">Primary for the target page</option><option value="secondary">Secondary</option></Select></Field>
            <Field label="Related pages" optional hint="Other pages that also cover it, one path per line. These feed the overlap check."><Textarea rows={2} value={edit.relatedText ?? ""} onChange={(e) => setEdit({ ...edit, relatedText: e.target.value })} /></Field>
            <Field label="Target audience" optional><Input value={edit.audience ?? ""} maxLength={200} onChange={(e) => setEdit({ ...edit, audience: e.target.value })} /></Field>
            <Field label="Content status"><Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{statuses.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Notes" optional><Textarea rows={2} value={edit.notes ?? ""} maxLength={2000} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
          </div>
        )}
      </Dialog>
    </div>
  );
}

export function OverlapReview({ k, status, note }: { k: string; status: string; note: string }) {
  const { busy, msg, act } = useAct();
  const [s, setS] = useState(status);
  const [n, setN] = useState(note);
  return (
    <div className="space-y-1.5">
      {msg && <p className="text-xs text-danger">{msg.text}</p>}
      <Select aria-label="Review status" value={s} onChange={(e) => setS(e.target.value)}><option value="open">To review</option><option value="keep_separate">Keep separate (intent differs)</option><option value="action_planned">Action planned</option><option value="done">Done</option></Select>
      <Input aria-label="Review note" value={n} onChange={(e) => setN(e.target.value)} placeholder="Note" maxLength={1000} />
      <Button size="sm" variant="secondary" busy={busy === "r"} disabled={s === status && n === note} onClick={() => void act("r", { op: "overlap.review", key: k, status: s, note: n }, "Review saved.")}>Save review</Button>
    </div>
  );
}

// ---------------------------------------------------------------- robots and weekly audit

export function RobotsForm({ rules, blockAll, weeklyAudit, fixed }: { rules: string[]; blockAll: boolean; weeklyAudit: boolean; fixed: readonly string[] }) {
  const { busy, msg, act } = useAct();
  const [text, setText] = useState(rules.join("\n"));
  const [block, setBlock] = useState(blockAll);
  const [weekly, setWeekly] = useState(weeklyAudit);
  const [confirm, setConfirm] = useState(false);
  const save = (confirmBlockAll: boolean) => void act("s", { op: "settings.save", rules: text, blockAll: block, weeklyAudit: weekly, confirmBlockAll }, "Settings saved.").then(() => setConfirm(false));
  return (
    <div className="space-y-4 rounded border border-line bg-white p-4">
      {msg && <Notice tone="error">{msg.text}</Notice>}
      <div>
        <p className="text-sm font-medium">Always blocked</p>
        <p className="mt-1 font-mono text-xs text-muted">{fixed.map((f) => `Disallow: ${f}`).join("  ·  ")}</p>
      </div>
      <Field label="Extra Disallow rules" optional hint="One path per line, such as /campaign-test. These are added to the rules above."><Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} className="font-mono" /></Field>
      <Choice label="Run the audit every week" description="Sunday night (Monday 02:00 UAE). Admin is notified only if it finds new critical or high issues." checked={weekly} onChange={(e) => setWeekly(e.target.checked)} />
      <div className="rounded border border-danger/30 bg-danger-tint p-3">
        <Choice label="Block search engines from the entire website" description="Writes Disallow: / for every crawler. Pages drop out of search results over time. Only for emergencies." checked={block} onChange={(e) => setBlock(e.target.checked)} />
      </div>
      <Button busy={busy === "s"} onClick={() => (block && !blockAll ? setConfirm(true) : save(false))}>Save settings</Button>
      <ConfirmDialog open={confirm} title="Block the whole website from search engines?" confirmLabel="Block the whole website" busy={busy === "s"} onCancel={() => setConfirm(false)} onConfirm={() => save(true)}>
        <p className="text-sm">robots.txt will tell every search engine not to crawl any page of uaegtm.com. Rankings and traffic from search can fall away until you switch this off again.</p>
      </ConfirmDialog>
    </div>
  );
}

export function GscProperty({ properties, current }: { properties: string[]; current: string | null }) {
  const { busy, msg, act } = useAct();
  const [p, setP] = useState(current ?? properties[0] ?? "");
  return (
    <div className="flex flex-wrap items-end gap-2">
      {msg && <Notice tone="error">{msg.text}</Notice>}
      <Field label="Search Console property"><Select value={p} onChange={(e) => setP(e.target.value)}>{properties.map((x) => <option key={x} value={x}>{x}</option>)}</Select></Field>
      <Button size="sm" variant="secondary" busy={busy === "p"} disabled={!p || p === current} onClick={() => void act("p", { op: "gsc.property", property: p }, "Property saved.")}>Use this property</Button>
    </div>
  );
}
export function GscDisconnect() {
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="quiet" onClick={() => setOpen(true)}>Disconnect</Button>
      <ConfirmDialog open={open} title="Disconnect Search Console?" confirmLabel="Disconnect" busy={busy === "d"} onCancel={() => setOpen(false)} onConfirm={() => void act("d", { op: "gsc.disconnect" }, "Search Console disconnected.").then(() => setOpen(false))}>
        <p className="text-sm">UAEGTM stops reading search data and asks Google to revoke its access. You can connect again at any time.</p>
      </ConfirmDialog>
    </>
  );
}
