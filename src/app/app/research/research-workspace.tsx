"use client";

// The research workspace: a description box, the structured report (suggestions, clearly labelled), the
// review screen that turns chosen suggestions into real searches, and saved research. Nothing here runs a
// search: each search opens on its own page only when the customer clicks it (confirmation).
import { ArrowLeft, ArrowRight, Bookmark, Check, ChevronDown, Info, ListChecks, Search, Send, Trash2, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { act } from "@/components/app/act";
import { Button, cx, Notice, useToast } from "@/components/ui";
import { planSearches, type Audience, type Report, type Role } from "@/lib/habibi/research-plan";

type Option = { id: string; label: string };
type Saved = { id: string; title: string; updatedAt: string; profile: boolean };
type Profile = { audiences: Audience[]; emirates: string[]; roles: Role[] };
type Initial = { id: string; prompt: string; title: string; report: Report; profile: Profile | null } | null;
type Turn = { role: "user" | "habibi"; text: string };

const EXAMPLES = ["I sell POS software. Find the types of businesses I should target in Dubai.", "We install commercial kitchen equipment across the UAE.", "I run a digital marketing agency for clinics in Abu Dhabi."];
const tag = "rounded-full px-2 py-0.5 text-[11px] font-semibold";

export function ResearchWorkspace({ workspaceId, enabled, emirates, saved, initial }: { workspaceId: string; enabled: boolean; emirates: Option[]; saved: Saved[]; initial: Initial }) {
  const router = useRouter();
  const { toast } = useToast();
  const [prompt, setPrompt] = useState(initial?.prompt ?? "");
  const [followUp, setFollowUp] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [report, setReport] = useState<Report | null>(initial?.report ?? null);
  const [researchId, setResearchId] = useState<string | null>(initial?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set((initial?.profile?.audiences ?? initial?.report.audiences ?? []).map((a) => a.name)));
  const [roles, setRoles] = useState<Set<string>>(new Set((initial?.profile?.roles ?? []).map((r) => r.title)));
  const [places, setPlaces] = useState<string[]>(initial?.profile?.emirates ?? initial?.report.emirates ?? []);
  const [keywords, setKeywords] = useState<Record<string, string>>(Object.fromEntries((initial?.profile?.audiences ?? []).map((a) => [a.name, a.keywords])));
  const [review, setReview] = useState(false);
  const label = useMemo(() => new Map(emirates.map((e) => [e.id, e.label])), [emirates]);

  async function ask(message: string, history: Turn[]) {
    setBusy(true);
    setError(null);
    setQuestion(null);
    try {
      const res = await fetch("/api/app/habibi/research", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workspaceId, message, turns: history }) });
      const data = (await res.json().catch(() => ({}))) as { kind?: string; report?: Report; question?: string; reply?: string; message?: string };
      if (!res.ok) return setError(data.message ?? "Habibi couldn't answer just now. Try again in a moment.");
      if (data.kind === "clarify") { setQuestion(data.question ?? null); setTurns([...history, { role: "user", text: message }, { role: "habibi", text: data.question ?? "" }]); return; }
      if (data.kind === "unsupported") return setError(data.reply ?? "Habibi research helps you find UAE business customers. Tell it what you sell.");
      if (data.report) {
        setReport(data.report);
        setPicked(new Set(data.report.audiences.map((a) => a.name)));
        setRoles(new Set());
        setPlaces(data.report.emirates);
        setKeywords({});
        setReview(false);
        setTurns([...history, { role: "user", text: message }, { role: "habibi", text: `Suggested audiences: ${data.report.audiences.map((a) => a.name).join(", ")}.` }]);
      }
    } finally {
      setBusy(false);
    }
  }

  const chosen = (report?.audiences ?? []).filter((a) => picked.has(a.name)).map((a) => ({ ...a, keywords: keywords[a.name] ?? a.keywords }));
  const chosenRoles = (report?.roles ?? []).filter((r) => roles.has(r.title));
  const plans = planSearches({ audiences: chosen, emirates: places, roles: chosenRoles });
  const toggle = (set: Set<string>, v: string) => { const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); return n; };

  async function save(): Promise<string | null> {
    if (!report) return null;
    const r = await act({ action: "research.save", workspaceId, researchId: researchId ?? undefined, title: report.product, prompt: prompt || turns.find((t) => t.role === "user")?.text || report.product, report });
    if (!r.ok) { setError(r.error); return null; }
    const id = (r as { id?: string }).id ?? researchId;
    setResearchId(id ?? null);
    return id ?? null;
  }
  async function saveProfile() {
    const id = await save();
    if (!id) return;
    const r = await act({ action: "research.save_profile", workspaceId, researchId: id, profile: { audiences: chosen.map((a) => ({ name: a.name, keywords: a.keywords })), emirates: places, roles: chosenRoles.map((x) => ({ title: x.title })) } });
    if (!r.ok) return setError(r.error);
    toast({ title: "Targeting profile saved" });
    router.refresh();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 space-y-5">
        {!enabled && <Notice tone="info">Habibi isn&apos;t switched on for this workspace yet. Saved research still opens below; new research needs Habibi.</Notice>}
        <form className="rounded-2xl border border-line bg-white p-4" onSubmit={(e) => { e.preventDefault(); if (prompt.trim()) ask(prompt.trim(), []); }}>
          <label htmlFor="research-prompt" className="text-sm font-semibold text-ink">What do you sell?</label>
          <textarea id="research-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={600} rows={3} placeholder="e.g. I sell POS software. Find the types of businesses I should target in Dubai." className="mt-2 w-full resize-y rounded-xl border border-line px-3 py-2.5 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand-green" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="flex flex-wrap gap-1.5">{EXAMPLES.map((x) => <button key={x} type="button" onClick={() => setPrompt(x)} className="rounded-full border border-line px-2.5 py-1 text-[12px] text-muted hover:bg-[#F4F6F2] hover:text-ink">{x.length > 46 ? `${x.slice(0, 44)}…` : x}</button>)}</span>
            <Button type="submit" disabled={busy || !enabled || !prompt.trim()}>{busy ? "Researching…" : "Research my audience"}<Send className="h-4 w-4" aria-hidden /></Button>
          </div>
        </form>

        {error && <p role="alert" className="rounded-xl border border-[#F2C9C4] bg-[#FDF3F2] px-4 py-3 text-sm text-[#912018]">{error}</p>}
        {question && (
          <form className="rounded-2xl border border-line bg-white p-4" onSubmit={(e) => { e.preventDefault(); if (followUp.trim()) { ask(followUp.trim(), turns); setFollowUp(""); } }}>
            <p className="text-sm font-semibold text-ink">Habibi asks: {question}</p>
            <div className="mt-2 flex gap-2"><input aria-label="Your answer" value={followUp} onChange={(e) => setFollowUp(e.target.value)} maxLength={600} className="h-10 flex-1 rounded-xl border border-line px-3 text-sm" /><Button type="submit" disabled={busy}>Answer</Button></div>
          </form>
        )}

        {report && !review && (
          <article aria-label="Research report" className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="border-b border-line bg-[#F7F9F5] px-5 py-4">
              <p className="text-xs font-semibold text-muted">Your product</p>
              <h2 className="mt-0.5 text-[20px] font-bold text-ink">{report.product}</h2>
              {report.purpose && <p className="mt-1 text-sm text-muted">{report.purpose}</p>}
              <p className="mt-3 flex items-start gap-2 text-[12.5px] text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />These are suggested commercial audiences, not verified purchasing requirements. Matching businesses appear only when you run a search.</p>
            </div>

            <section className="px-5 py-4" aria-labelledby="aud-h">
              <div className="flex items-baseline justify-between gap-3"><h3 id="aud-h" className="text-[15px] font-semibold">Suggested business audiences</h3><span className="text-xs text-muted">{picked.size} of {report.audiences.length} selected</span></div>
              <ul className="mt-3 space-y-2">
                {report.audiences.map((a) => {
                  const on = picked.has(a.name);
                  return (
                    <li key={a.name} className={cx("rounded-xl border p-3", on ? "border-brand-green bg-[#F4FAF6]" : "border-line")}>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex flex-1 items-center gap-2.5 text-[15px] font-semibold text-ink"><input type="checkbox" checked={on} onChange={() => setPicked(toggle(picked, a.name))} className="h-4 w-4 accent-[#00843D]" />{a.name}</label>
                        <span className={cx(tag, "bg-[#EEF1EA] text-muted")}>Suggestion</span>
                        {a.category ? <span className={cx(tag, "bg-[#DCE5D5] text-[#244B3B]")}>Category: {a.categoryLabel}</span> : <span className={cx(tag, "border border-dashed border-[#244B3B]/40 text-[#244B3B]")}>Keyword match: {a.keywords}</span>}
                        {a.industry && <span className={cx(tag, "bg-[#DCE5D5] text-[#244B3B]")}>Industry: {a.industry}</span>}
                      </div>
                      {a.why && (
                        <details className="group mt-1.5 pl-6">
                          <summary className="flex cursor-pointer list-none items-center gap-1 text-[13px] text-muted hover:text-ink">Why this audience<ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden /></summary>
                          <p className="mt-1 text-[13.5px] text-ink">{a.why}</p>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="border-t border-line px-5 py-4" aria-labelledby="em-h">
              <h3 id="em-h" className="text-[15px] font-semibold">Target emirates</h3>
              <p className="text-xs text-muted">{report.emirates.length ? "Suggested from your description. Change them freely." : "None suggested: all seven emirates are searched unless you pick some."}</p>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Target emirates">
                {emirates.map((e) => { const on = places.includes(e.id); return <button key={e.id} type="button" aria-pressed={on} onClick={() => setPlaces(on ? places.filter((x) => x !== e.id) : [...places, e.id])} className={cx("rounded-full border px-3 py-1 text-[13px]", on ? "border-forest bg-forest text-white" : "border-line text-ink hover:bg-[#F4F6F2]")}>{e.label}</button>; })}
              </div>
            </section>

            {report.characteristics.length > 0 && (
              <section className="border-t border-line px-5 py-4" aria-labelledby="ch-h">
                <h3 id="ch-h" className="text-[15px] font-semibold">Businesses that may fit</h3>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">{report.characteristics.map((c) => <li key={c} className="flex gap-2 text-[13.5px]"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-green" aria-hidden />{c}</li>)}</ul>
              </section>
            )}

            {report.roles.length > 0 && (
              <section className="border-t border-line px-5 py-4" aria-labelledby="ro-h">
                <h3 id="ro-h" className="text-[15px] font-semibold">Decision-maker roles</h3>
                <p className="text-xs text-muted">Optional. Selected roles become People searches with their job title.</p>
                <ul className="mt-2 space-y-1.5">
                  {report.roles.map((r) => (
                    <li key={r.title} className="flex items-start gap-2.5 text-[13.5px]"><input type="checkbox" aria-label={`Include ${r.title}`} checked={roles.has(r.title)} onChange={() => setRoles(toggle(roles, r.title))} className="mt-0.5 h-4 w-4 accent-[#00843D]" /><span><span className="font-semibold">{r.title}</span>{r.why && <span className="text-muted"> · {r.why}</span>}</span></li>
                  ))}
                </ul>
              </section>
            )}

            {report.unsupported.length > 0 && <p className="border-t border-line px-5 py-3 text-[13px] text-muted">UAEGTM can&apos;t search by: {report.unsupported.join(", ")}.</p>}
            {report.nextSteps.length > 0 && (
              <section className="border-t border-line px-5 py-4" aria-labelledby="ns-h">
                <h3 id="ns-h" className="text-[15px] font-semibold">Recommended next steps</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13.5px]">{report.nextSteps.map((n) => <li key={n}>{n}</li>)}</ol>
              </section>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-line bg-[#F7F9F5] px-5 py-4">
              <Button type="button" disabled={!picked.size} onClick={() => setReview(true)}>Build My Target Audience<ArrowRight className="h-4 w-4" aria-hidden /></Button>
              <Button type="button" variant="secondary" onClick={async () => { const id = await save(); if (id) { toast({ title: "Research saved" }); router.refresh(); } }}><Bookmark className="h-4 w-4" aria-hidden />{researchId ? "Save changes" : "Save research"}</Button>
            </div>
            <form className="flex gap-2 border-t border-line px-5 py-4" onSubmit={(e) => { e.preventDefault(); if (followUp.trim()) { ask(followUp.trim(), turns.length ? turns : [{ role: "user", text: prompt }]); setFollowUp(""); } }}>
              <input aria-label="Refine or ask a follow-up" value={followUp} onChange={(e) => setFollowUp(e.target.value)} maxLength={600} placeholder="Refine: e.g. only food businesses, or add Sharjah" className="h-10 flex-1 rounded-xl border border-line px-3 text-sm" />
              <Button type="submit" variant="secondary" disabled={busy || !enabled}>Refine</Button>
            </form>
          </article>
        )}

        {report && review && (
          <section aria-label="Review your target audience" className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div><h2 className="text-[18px] font-bold">Review your target audience</h2><p className="text-[13px] text-muted">These are the searches UAEGTM will run, with its own filters. Nothing runs until you open a search.</p></div>
              <Button type="button" variant="quiet" onClick={() => setReview(false)}><ArrowLeft className="h-4 w-4" aria-hidden />Back to the report</Button>
            </div>
            <ul className="divide-y divide-line">
              {chosen.map((a) => (
                <li key={a.name} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="min-w-[9rem] flex-1 text-[14.5px] font-semibold">{a.name}</span>
                  {a.category ? <span className={cx(tag, "bg-[#DCE5D5] text-[#244B3B]")}>Category: {a.categoryLabel}</span> : <label className="flex items-center gap-2 text-[12.5px] text-muted">Keywords<input value={keywords[a.name] ?? a.keywords} onChange={(e) => setKeywords({ ...keywords, [a.name]: e.target.value.slice(0, 60) })} className="h-8 w-40 rounded-lg border border-line px-2 text-sm text-ink" /></label>}
                  <button type="button" aria-label={`Remove ${a.name}`} onClick={() => setPicked(toggle(picked, a.name))} className="rounded-full p-1.5 text-muted hover:bg-[#F4F6F2] hover:text-ink"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            <p className="border-t border-line px-5 py-3 text-[13px]"><span className="font-semibold">Emirates:</span> {places.length ? places.map((p) => label.get(p) ?? p).join(", ") : "All seven"} <button type="button" onClick={() => setReview(false)} className="ml-1 text-brand-green hover:underline">Change</button></p>
            <div className="border-t border-line bg-[#F7F9F5] px-5 py-4">
              <h3 className="flex items-center gap-2 text-[14.5px] font-semibold"><ListChecks className="h-4 w-4 text-brand-green" aria-hidden />Searches to run</h3>
              {plans.length ? (
                <ul className="mt-3 space-y-2">
                  {plans.map((p) => (
                    <li key={p.path + p.params} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-[14px] font-semibold">{p.basis === "role" ? <UserRound className="h-4 w-4 text-muted" aria-hidden /> : <Search className="h-4 w-4 text-muted" aria-hidden />}{p.label}</span>
                        <span className="mt-1 flex flex-wrap gap-1">{[...new URLSearchParams(p.params)].map(([k, v]) => <span key={k} className="rounded-md bg-[#EEF1EA] px-1.5 py-0.5 text-[11px] text-muted">{FILTER[k] ?? k}: {k === "emirate" ? v.split(",").map((x) => label.get(x) ?? x).join(", ") : k === "category" ? chosen.filter((a) => a.category && v.split(",").includes(a.category)).map((a) => a.categoryLabel).join(", ") : v}</span>)}</span>
                      </span>
                      <Link href={`${p.path}?${p.params}`} className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-1.5 text-[13px] font-semibold text-white hover:opacity-90">Run search<ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-muted">Pick at least one audience.</p>}
              <p className="mt-3 text-[12.5px] text-muted">Results, and how many there are, come only from the search itself. Searching and previewing are free.</p>
              <div className="mt-4"><Button type="button" variant="secondary" disabled={!chosen.length} onClick={saveProfile}><Bookmark className="h-4 w-4" aria-hidden />Save as targeting profile</Button></div>
            </div>
          </section>
        )}
      </div>

      <aside aria-label="Saved research" className="self-start rounded-2xl border border-line bg-white p-4">
        <h2 className="text-[14px] font-semibold">Saved research</h2>
        <p className="text-xs text-muted">Private to you. Separate from your lists.</p>
        {saved.length ? (
          <ul className="mt-3 space-y-1">
            {saved.map((s) => (
              <li key={s.id} className={cx("group flex items-center gap-1 rounded-lg", s.id === researchId && "bg-[#F4FAF6]")}>
                <Link href={`/app/research?id=${s.id}`} className="min-w-0 flex-1 px-2 py-1.5"><span className="block truncate text-[13.5px] font-medium">{s.title}</span><span className="block text-[11.5px] text-muted">{s.profile ? "Targeting profile · " : ""}{new Date(s.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dubai" })}</span></Link>
                <button type="button" aria-label={`Delete ${s.title}`} onClick={async () => { const r = await act({ action: "research.delete", workspaceId, researchId: s.id }); if (r.ok) { if (s.id === researchId) router.push("/app/research"); router.refresh(); } }} className="rounded p-1.5 text-muted opacity-60 hover:bg-[#F4F6F2] hover:text-ink group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-[13px] text-muted">Nothing saved yet.</p>}
        {researchId && <Link href="/app/research" className="mt-3 inline-block text-[13px] font-medium text-brand-green hover:underline">New research</Link>}
      </aside>
    </div>
  );
}

const FILTER: Record<string, string> = { q: "Keywords", category: "Category", emirate: "Emirate", industry: "Industry", title: "Job titles", seniority: "Seniority", function: "Job function" };
