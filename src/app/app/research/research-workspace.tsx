"use client";

// Habibi Research (founder brief 2026-12-24; branded redesign 2026-12-25). An Olive Forest research header with
// the description box, the structured report (every suggestion labelled as one), a target-audience summary that
// follows the page, and a review step that turns chosen suggestions into real searches. Nothing here runs a
// search: each opens on its own page only when the customer clicks "Run search" (their confirmation).
// Palette: Olive Forest #244B3B, Sage #DCE5D5, Warm Charcoal #30342D, Cream #F5EFE3, White (C-102).
import { ArrowLeft, ArrowRight, Bookmark, Building2, Check, ChevronDown, Compass, Info, Lightbulb, MapPin, Search, Send, Sparkles, Store, Trash2, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { act } from "@/components/app/act";
import { cx, useToast } from "@/components/ui";
import { planSearches, type Audience, type Report, type Role } from "@/lib/habibi/research-plan";

type Option = { id: string; label: string };
type Saved = { id: string; title: string; updatedAt: string; profile: boolean };
type Profile = { audiences: Audience[]; emirates: string[]; roles: Role[] };
type Initial = { id: string; prompt: string; title: string; report: Report; profile: Profile | null } | null;
type Turn = { role: "user" | "habibi"; text: string };

const EXAMPLES = ["I sell POS software. Find the types of businesses I should target in Dubai.", "We install commercial kitchen equipment across the UAE.", "I run a digital marketing agency for clinics in Abu Dhabi."];
const FILTER: Record<string, string> = { q: "Keywords", category: "Category", emirate: "Emirate", industry: "Industry", title: "Job titles", seniority: "Seniority", function: "Job function" };
const OLIVE = "bg-[#244B3B]";
const btn = "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244B3B] disabled:cursor-not-allowed disabled:opacity-50";
const primary = cx(btn, OLIVE, "px-5 py-2.5 text-[14px] text-[#F5EFE3] hover:bg-[#1C3B2E]");
const secondary = cx(btn, "border border-[#30342D]/15 bg-white px-4 py-2.5 text-[14px] text-[#30342D] hover:border-[#244B3B]");
const chip = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold";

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
  const where = places.length ? places.map((p) => label.get(p) ?? p).join(", ") : "All seven emirates";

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
  const step = review ? 2 : report ? 1 : 0;

  return (
    <div className="space-y-6 text-[#30342D]">
      {/* Header (redesign 2026-12-25): a compact title row and the step you're on; the composer carries the page. */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <span aria-hidden className={cx("flex size-12 shrink-0 items-center justify-center rounded-2xl text-[#F5EFE3] shadow-[0_10px_24px_-12px_rgb(36_75_59/0.7)]", OLIVE)}><Sparkles size={22} /></span>
          <div>
            <h1 id="research-title" className="text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-[32px]">Habibi research</h1>
            <p className="mt-1 max-w-[38rem] text-[15px] leading-6 text-[#30342D]/80">Describe what you sell. Habibi suggests which UAE businesses to target and turns them into real searches.</p>
          </div>
        </div>
        <ol aria-label="Progress" className="flex items-center gap-1.5 text-[13px] font-semibold">
          {["Describe", "Review", "Search"].map((t, i) => (
            <li key={t} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden className={cx("h-px w-5", i <= step ? "bg-[#244B3B]" : "bg-[#30342D]/20")} />}
              <span className={cx("flex items-center gap-1.5 rounded-full px-3 py-1.5", i === step ? "bg-[#244B3B] text-[#F5EFE3]" : i < step ? "bg-[#DCE5D5] text-[#244B3B]" : "bg-white text-[#30342D]/75 ring-1 ring-inset ring-[#30342D]/15")}>
                {i < step ? <Check size={13} aria-hidden /> : <span aria-hidden className="tabular-nums">{i + 1}</span>}{t}{i === step && <span className="sr-only"> (current step)</span>}
              </span>
            </li>
          ))}
        </ol>
      </header>

      {/* Composer: the question, then three full example briefs to start from. */}
      <section aria-labelledby="composer-title" className="overflow-hidden rounded-[26px] border border-[#244B3B]/20 bg-white shadow-[0_24px_60px_-40px_rgb(36_75_59/0.55)]">
        <form className="p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); if (prompt.trim()) ask(prompt.trim(), []); }}>
          <h2 id="composer-title" className="sr-only">Describe what you sell</h2>
          <label htmlFor="research-prompt" className="text-[14px] font-semibold text-[#244B3B]">What do you sell?</label>
          <textarea id="research-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={600} rows={3} placeholder="e.g. I sell POS software. Find the types of businesses I should target in Dubai." className="mt-2 w-full resize-none rounded-2xl border border-[#30342D]/12 bg-[#F5EFE3]/40 px-4 py-3 text-[16px] leading-7 text-[#30342D] placeholder:text-[#30342D]/55 focus:border-[#244B3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#244B3B]/20" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-[#30342D]/80">Say what you sell, who buys it and where. Suggestions are hypotheses to check, never facts.</p>
            <span className="flex items-center gap-3">
              <span className="text-[12px] tabular-nums text-[#30342D]/80">{prompt.length}/600</span>
              <button type="submit" disabled={busy || !enabled || !prompt.trim()} className={primary}>{busy ? "Researching…" : "Research my audience"}<Send size={15} aria-hidden /></button>
            </span>
          </div>
          {!enabled && <p className="mt-3 rounded-xl bg-[#F5EFE3] px-3 py-2 text-[13.5px]">Habibi isn&apos;t switched on for this workspace yet. Saved research still opens; new research needs Habibi.</p>}
        </form>
        {!report && (
          <div className="border-t border-[#30342D]/10 bg-[#F5EFE3]/50 p-5 sm:p-6">
            <p className="text-[13px] font-semibold text-[#30342D]/80">Start from an example</p>
            <ul className="mt-3 grid gap-3 md:grid-cols-3">
              {EXAMPLES.map((x, i) => {
                const Ico = [Store, Building2, Compass][i] ?? Lightbulb;
                return (
                  <li key={x}>
                    <button type="button" onClick={() => setPrompt(x)} className="flex h-full w-full items-start gap-3 rounded-2xl border border-[#30342D]/10 bg-white p-4 text-left text-[14px] leading-6 hover:border-[#244B3B]/50 focus-visible:outline-2 focus-visible:outline-[#244B3B]">
                      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#DCE5D5] text-[#244B3B]"><Ico size={16} /></span>
                      <span>{x}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {error && <p role="alert" className="flex items-start gap-2 rounded-2xl border border-[#F2C9C4] bg-[#FDF3F2] px-4 py-3 text-[14px] text-[#912018]"><Info size={16} aria-hidden className="mt-0.5 shrink-0" />{error}</p>}
      {question && (
        <form className="flex flex-wrap items-center gap-3 rounded-[22px] border border-[#244B3B]/20 bg-[#DCE5D5]/50 p-4" onSubmit={(e) => { e.preventDefault(); if (followUp.trim()) { ask(followUp.trim(), turns); setFollowUp(""); } }}>
          <span aria-hidden className={cx("flex size-9 shrink-0 items-center justify-center rounded-full text-[#F5EFE3]", OLIVE)}><Sparkles size={16} /></span>
          <p className="min-w-[12rem] flex-1 text-[15px] font-semibold text-[#244B3B]">Habibi asks: {question}</p>
          <input aria-label="Your answer" value={followUp} onChange={(e) => setFollowUp(e.target.value)} maxLength={600} className="h-10 min-w-[14rem] flex-1 rounded-full border border-[#30342D]/15 bg-white px-4 text-[14px]" />
          <button type="submit" disabled={busy} className={primary}>Answer</button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          {busy && !report && (
            <div role="status" className="rounded-[24px] border border-[#30342D]/10 bg-white p-6">
              <p className="flex items-center gap-2 text-[15px] font-semibold text-[#244B3B]"><Sparkles size={16} aria-hidden className="animate-pulse" />Habibi is researching your audience…</p>
              <div aria-hidden className="mt-5 grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#F5EFE3]" />)}</div>
            </div>
          )}

          {!report && !busy && (
            <section aria-labelledby="preview-title" className="overflow-hidden rounded-[26px] border border-[#30342D]/10 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#30342D]/10 px-6 py-4">
                <h2 id="preview-title" className="text-[16px] font-semibold">What a report looks like</h2>
                <span className={cx(chip, "bg-[#F5EFE3] text-[#30342D]/80")}>Example for POS software</span>
              </div>
              <ol className="divide-y divide-[#30342D]/10">
                {[[Store, "Business audiences", "Restaurants, cafés and retail shops", "Each with a reason it may fit and the category or keyword search behind it."], [MapPin, "Where to look", "Dubai, Sharjah", "The emirates that fit what you described. Change them before you search."], [UserRound, "Who decides", "Owner, Operations Manager", "Only when a role plausibly makes the purchase, as a People search."], [Search, "Real searches", "3 searches ready to open", "Nothing runs until you open one; counts and records come from UAEGTM."]].map(([I, t, ex, l]) => {
                  const Ico = I as typeof Store;
                  return (
                    <li key={t as string} className="grid gap-3 px-6 py-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center">
                      <span className="flex items-center gap-3 text-[14.5px] font-semibold"><span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-[#DCE5D5] text-[#244B3B]"><Ico size={16} /></span>{t as string}</span>
                      <span><span className="block text-[15px] font-medium text-[#244B3B]">{ex as string}</span><span className="block text-[13.5px] leading-6 text-[#30342D]/80">{l as string}</span></span>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {report && !review && (
            <article aria-label="Research report" className="overflow-hidden rounded-[26px] border border-[#30342D]/10 bg-white">
              <header className="border-b border-[#30342D]/10 bg-[#F5EFE3]/60 px-6 py-5">
                <p className="text-[12.5px] font-semibold text-[#244B3B]">Your product</p>
                <h2 className="mt-0.5 text-[24px] font-bold tracking-[-0.01em]">{report.product}</h2>
                {report.purpose && <p className="mt-1 text-[14.5px] text-[#30342D]/75">{report.purpose}</p>}
                <ul aria-label="How to read this report" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-[#30342D]/75">
                  <li className="flex items-center gap-1.5"><span className={cx(chip, "bg-[#F5EFE3] text-[#30342D]")}>Suggestion</span>Habibi&apos;s idea, not a fact</li>
                  <li className="flex items-center gap-1.5"><span className={cx(chip, "bg-[#DCE5D5] text-[#244B3B]")}>Category</span>a filter UAEGTM has</li>
                  <li className="flex items-center gap-1.5"><span className={cx(chip, "border border-dashed border-[#244B3B]/50 text-[#244B3B]")}>Keyword match</span>searched by words</li>
                </ul>
                <p className="mt-3 flex items-start gap-2 text-[12.5px] text-[#30342D]/80"><Info size={14} aria-hidden className="mt-0.5 shrink-0" />These are suggested commercial audiences, not verified purchasing requirements. Matching businesses appear only when you run a search.</p>
              </header>

              <section className="px-6 py-5" aria-labelledby="aud-h">
                <div className="flex items-baseline justify-between gap-3"><h3 id="aud-h" className="text-[16px] font-semibold">Suggested business audiences</h3><span className="text-[12.5px] text-[#30342D]/80">{picked.size} of {report.audiences.length} selected</span></div>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {report.audiences.map((a, i) => {
                    const on = picked.has(a.name);
                    return (
                      <li key={a.name} className={cx("relative rounded-[18px] border p-4 transition-colors", on ? "border-[#244B3B] bg-[#DCE5D5]/35" : "border-[#30342D]/12 bg-white")}>
                        <label className="relative flex cursor-pointer items-start gap-3">
                          <input type="checkbox" checked={on} onChange={() => setPicked(toggle(picked, a.name))} className="peer absolute left-0 top-0.5 z-10 size-5 cursor-pointer opacity-0" />
                          <span aria-hidden className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#244B3B]", on ? "border-[#244B3B] bg-[#244B3B] text-[#F5EFE3]" : "border-[#30342D]/30 bg-white")}>{on && <Check size={12} strokeWidth={3} />}</span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2"><span className="text-[15.5px] font-semibold">{a.name}</span><span aria-hidden className="text-[11.5px] font-semibold tabular-nums text-[#244B3B]">{String(i + 1).padStart(2, "0")}</span></span>
                            <span className="mt-2 flex flex-wrap gap-1.5">
                              <span className={cx(chip, "bg-[#F5EFE3] text-[#30342D]")}>Suggestion</span>
                              {a.category ? <span className={cx(chip, "bg-[#DCE5D5] text-[#244B3B]")}><Store size={11} aria-hidden />Category: {a.categoryLabel}</span> : <span className={cx(chip, "border border-dashed border-[#244B3B]/50 text-[#244B3B]")}><Search size={11} aria-hidden />Keyword match: {a.keywords}</span>}
                              {a.industry && <span className={cx(chip, "bg-[#DCE5D5] text-[#244B3B]")}><Building2 size={11} aria-hidden />Industry: {a.industry}</span>}
                            </span>
                          </span>
                        </label>
                        {a.why && (
                          <details className="group mt-3 border-t border-[#30342D]/10 pt-2.5 pl-8">
                            <summary className="flex cursor-pointer list-none items-center gap-1 text-[13px] font-medium text-[#244B3B]">Why this audience<ChevronDown size={14} aria-hidden className="transition-transform group-open:rotate-180" /></summary>
                            <p className="mt-1.5 text-[13.5px] leading-6 text-[#30342D]/85">{a.why}</p>
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="border-t border-[#30342D]/10 px-6 py-5" aria-labelledby="em-h">
                <h3 id="em-h" className="text-[16px] font-semibold">Target emirates</h3>
                <p className="mt-0.5 text-[12.5px] text-[#30342D]/80">{report.emirates.length ? "Suggested from your description. Change them freely." : "None suggested: all seven emirates are searched unless you pick some."}</p>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Target emirates">
                  {emirates.map((e) => { const on = places.includes(e.id); return <button key={e.id} type="button" aria-pressed={on} onClick={() => setPlaces(on ? places.filter((x) => x !== e.id) : [...places, e.id])} className={cx("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium", on ? "border-[#244B3B] bg-[#244B3B] text-[#F5EFE3]" : "border-[#30342D]/15 bg-white hover:border-[#244B3B]")}>{on && <Check size={13} strokeWidth={3} aria-hidden />}{e.label}</button>; })}
                </div>
              </section>

              {(report.characteristics.length > 0 || report.roles.length > 0) && (
                <div className="grid border-t border-[#30342D]/10 md:grid-cols-2">
                  {report.characteristics.length > 0 && (
                    <section className="px-6 py-5" aria-labelledby="ch-h">
                      <h3 id="ch-h" className="text-[16px] font-semibold">Businesses that may fit</h3>
                      <ul className="mt-3 space-y-2">{report.characteristics.map((c) => <li key={c} className="flex gap-2.5 text-[14px]"><span aria-hidden className="mt-[3px] flex size-4 shrink-0 items-center justify-center rounded-full bg-[#DCE5D5] text-[#244B3B]"><Check size={10} strokeWidth={3} /></span>{c}</li>)}</ul>
                    </section>
                  )}
                  {report.roles.length > 0 && (
                    <section className="border-t border-[#30342D]/10 px-6 py-5 md:border-l md:border-t-0" aria-labelledby="ro-h">
                      <h3 id="ro-h" className="text-[16px] font-semibold">Decision-maker roles</h3>
                      <p className="mt-0.5 text-[12.5px] text-[#30342D]/80">Optional. Selected roles become People searches.</p>
                      <ul className="mt-3 space-y-2.5">
                        {report.roles.map((r) => (
                          <li key={r.title} className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" aria-label={`Include ${r.title}`} checked={roles.has(r.title)} onChange={() => setRoles(toggle(roles, r.title))} className="mt-0.5 h-4 w-4 accent-[#244B3B]" /><span><span className="font-semibold">{r.title}</span>{r.why && <span className="block text-[13px] text-[#30342D]/80">{r.why}</span>}</span></li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              )}

              {report.unsupported.length > 0 && <p className="border-t border-[#30342D]/10 px-6 py-3 text-[13px] text-[#30342D]/80">UAEGTM can&apos;t search by: {report.unsupported.join(", ")}.</p>}
              {report.nextSteps.length > 0 && (
                <section className="border-t border-[#30342D]/10 px-6 py-5" aria-labelledby="ns-h">
                  <h3 id="ns-h" className="text-[16px] font-semibold">Recommended next steps</h3>
                  <ol className="mt-3 grid gap-2 sm:grid-cols-2">{report.nextSteps.map((n, i) => <li key={n} className="flex items-start gap-3 rounded-xl bg-[#F5EFE3]/60 px-3 py-2.5 text-[13.5px]"><span aria-hidden className={cx("flex size-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold text-[#F5EFE3]", OLIVE)}>{i + 1}</span>{n}</li>)}</ol>
                </section>
              )}

              <form className="flex flex-wrap gap-2 border-t border-[#30342D]/10 bg-[#F5EFE3]/40 px-6 py-4" onSubmit={(e) => { e.preventDefault(); if (followUp.trim()) { ask(followUp.trim(), turns.length ? turns : [{ role: "user", text: prompt }]); setFollowUp(""); } }}>
                <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-[#DCE5D5] text-[#244B3B]"><Sparkles size={16} /></span>
                <input aria-label="Refine or ask a follow-up" value={followUp} onChange={(e) => setFollowUp(e.target.value)} maxLength={600} placeholder="Refine: e.g. only food businesses, or add Sharjah" className="h-10 min-w-[12rem] flex-1 rounded-full border border-[#30342D]/15 bg-white px-4 text-[14px]" />
                <button type="submit" disabled={busy || !enabled} className={secondary}>Refine</button>
              </form>
            </article>
          )}

          {report && review && (
            <section aria-label="Review your target audience" className="overflow-hidden rounded-[26px] border border-[#30342D]/10 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#30342D]/10 px-6 py-5">
                <div><h2 className="text-[20px] font-bold">Review your target audience</h2><p className="mt-0.5 text-[13.5px] text-[#30342D]/80">These are the searches UAEGTM will run, with its own filters. Nothing runs until you open a search.</p></div>
                <button type="button" onClick={() => setReview(false)} className={secondary}><ArrowLeft size={15} aria-hidden />Back to the report</button>
              </div>
              <ul className="divide-y divide-[#30342D]/10">
                {chosen.map((a) => (
                  <li key={a.name} className="flex flex-wrap items-center gap-3 px-6 py-3.5">
                    <span className="min-w-[9rem] flex-1 text-[15px] font-semibold">{a.name}</span>
                    {a.category ? <span className={cx(chip, "bg-[#DCE5D5] text-[#244B3B]")}>Category: {a.categoryLabel}</span> : <label className="flex items-center gap-2 text-[12.5px] font-medium text-[#30342D]/80">Keywords<input value={keywords[a.name] ?? a.keywords} onChange={(e) => setKeywords({ ...keywords, [a.name]: e.target.value.slice(0, 60) })} className="h-9 w-44 rounded-full border border-[#30342D]/15 px-3 text-[14px] text-[#30342D]" /></label>}
                    <button type="button" aria-label={`Remove ${a.name}`} onClick={() => setPicked(toggle(picked, a.name))} className="rounded-full p-1.5 text-[#30342D]/80 hover:bg-[#F5EFE3] hover:text-[#30342D]"><X size={16} /></button>
                  </li>
                ))}
              </ul>
              <p className="flex flex-wrap items-center gap-2 border-t border-[#30342D]/10 px-6 py-3 text-[13.5px]"><MapPin size={14} aria-hidden className="text-[#244B3B]" /><span className="font-semibold">Emirates:</span> {where}<button type="button" onClick={() => setReview(false)} className="font-semibold text-[#244B3B] underline-offset-2 hover:underline">Change</button></p>
              <div className="border-t border-[#30342D]/10 bg-[#F5EFE3]/50 px-6 py-5">
                <h3 className="flex items-center gap-2 text-[15px] font-semibold"><Compass size={16} aria-hidden className="text-[#244B3B]" />Searches to run</h3>
                {plans.length ? (
                  <ul className="mt-3 space-y-2.5">
                    {plans.map((p) => (
                      <li key={p.path + p.params} className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#30342D]/10 bg-white px-4 py-3.5">
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 text-[14.5px] font-semibold"><span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-[#DCE5D5] text-[#244B3B]">{p.basis === "role" ? <UserRound size={14} /> : p.basis === "industry" ? <Building2 size={14} /> : <Store size={14} />}</span>{p.label}</span>
                          <span className="mt-2 flex flex-wrap gap-1">{[...new URLSearchParams(p.params)].map(([k, v]) => <span key={k} className="rounded-md bg-[#F5EFE3] px-2 py-0.5 text-[11.5px] text-[#30342D]/80">{FILTER[k] ?? k}: {k === "emirate" ? v.split(",").map((x) => label.get(x) ?? x).join(", ") : k === "category" ? chosen.filter((a) => a.category && v.split(",").includes(a.category)).map((a) => a.categoryLabel).join(", ") : v}</span>)}</span>
                        </span>
                        <Link href={`${p.path}?${p.params}`} className={cx(btn, OLIVE, "px-4 py-2 text-[13.5px] text-[#F5EFE3] hover:bg-[#1C3B2E]")}>Run search<ArrowRight size={14} aria-hidden /></Link>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-[14px] text-[#30342D]/80">Pick at least one audience.</p>}
                <p className="mt-3 text-[12.5px] text-[#30342D]/80">Results, and how many there are, come only from the search itself. Searching and previewing are free.</p>
                <div className="mt-4"><button type="button" disabled={!chosen.length} onClick={saveProfile} className={secondary}><Bookmark size={15} aria-hidden />Save as targeting profile</button></div>
              </div>
            </section>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {report && (
            <section aria-label="Your target audience" className="overflow-hidden rounded-[22px] border border-[#244B3B]/25 bg-white">
              <div className={cx("px-5 py-4 text-[#F5EFE3]", OLIVE)}>
                <p className="text-[12.5px] font-semibold text-[#DCE5D5]">Your target audience</p>
                <p className="mt-1 text-[22px] font-bold tabular-nums">{chosen.length} <span className="text-[14px] font-semibold text-[#F5EFE3]/85">{chosen.length === 1 ? "audience" : "audiences"}</span></p>
              </div>
              <dl className="space-y-2.5 px-5 py-4 text-[13.5px]">
                <div><dt className="text-[12px] text-[#30342D]/80">Emirates</dt><dd className="font-medium">{where}</dd></div>
                <div><dt className="text-[12px] text-[#30342D]/80">Roles</dt><dd className="font-medium">{chosenRoles.length ? chosenRoles.map((r) => r.title).join(", ") : "None"}</dd></div>
                <div><dt className="text-[12px] text-[#30342D]/80">Searches</dt><dd className="font-medium">{plans.length}</dd></div>
              </dl>
              {!review && (
                <div className="space-y-2 border-t border-[#30342D]/10 px-5 py-4">
                  <button type="button" disabled={!picked.size} onClick={() => setReview(true)} className={cx(primary, "w-full")}>Build My Target Audience<ArrowRight size={15} aria-hidden /></button>
                  <button type="button" onClick={async () => { const id = await save(); if (id) { toast({ title: "Research saved" }); router.refresh(); } }} className={cx(secondary, "w-full")}><Bookmark size={15} aria-hidden />{researchId ? "Save changes" : "Save research"}</button>
                </div>
              )}
            </section>
          )}

          <aside aria-label="Saved research" className="rounded-[22px] border border-[#30342D]/10 bg-white p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold"><Bookmark size={15} aria-hidden className="text-[#244B3B]" />Saved research</h2>
            <p className="mt-0.5 text-[12px] text-[#30342D]/80">Private to you. Separate from your lists.</p>
            {saved.length ? (
              <ul className="mt-3 space-y-1">
                {saved.map((s) => (
                  <li key={s.id} className={cx("group flex items-center gap-1 rounded-xl", s.id === researchId ? "bg-[#DCE5D5]/60" : "hover:bg-[#F5EFE3]/70")}>
                    <Link href={`/app/research?id=${s.id}`} className="min-w-0 flex-1 px-2.5 py-2"><span className="block truncate text-[13.5px] font-semibold">{s.title}</span><span className="block text-[11.5px] text-[#30342D]/80">{s.profile ? "Targeting profile · " : ""}{new Date(s.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dubai" })}</span></Link>
                    <button type="button" aria-label={`Delete ${s.title}`} onClick={async () => { const r = await act({ action: "research.delete", workspaceId, researchId: s.id }); if (r.ok) { if (s.id === researchId) router.push("/app/research"); router.refresh(); } }} className="rounded-lg p-2 text-[#30342D]/80 hover:bg-white hover:text-[#30342D]"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 rounded-xl bg-[#F5EFE3]/70 px-3 py-3 text-[13px] text-[#30342D]/80">Nothing saved yet. Save a report to come back to it.</p>}
            {researchId && <Link href="/app/research" className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-[#244B3B] hover:underline"><Sparkles size={13} aria-hidden />New research</Link>}
          </aside>
        </div>
      </div>
    </div>
  );
}
