// "How UAEGTM works" on the homepage (C-110): an editorial walkthrough of the real customer journey in five
// full-width steps on alternating cream, white and Olive Forest surfaces. Each step has its explanation, an
// example, details and a screen drawn from the app's own wording (record tabs, filter groups, the reveal
// quote, export choices, saved lists, lead statuses). Fictional records; contact values are never shown;
// no credit prices while those are test values (O-03). Text lives in src/lib/marketing/home.ts.
import { ArrowRight, Building2, Check, Download, EyeOff, ListPlus, Lock, Sparkles, Store, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";
import { WALKTHROUGH, type WalkStep } from "@/lib/marketing/home";
import { AppWindow, Box, Chip, FacetBlock, Monogram, OnFile, SearchBox } from "./app-screen";
import { Eyebrow, H2, Mark, Painted, Underlink, WRAP } from "./kit";

type Tone = "cream" | "white" | "olive";

function StepText({ s, tone, href }: { s: WalkStep; tone: Tone; href: (p: string) => string }) {
  const dark = tone === "olive";
  return (
    <div className="min-w-0">
      {/* Decorative step number, drawn as a graphic; the step is named in text just below. */}
      <svg aria-hidden viewBox="0 0 150 86" className="h-[64px] w-auto md:h-[86px]">
        <text x="-4" y="80" fontSize="108" fill={dark ? "#F5EFE3" : "#244B3B"} fillOpacity={dark ? 0.22 : 0.13} style={{ fontFamily: "var(--font-outfit), sans-serif", fontWeight: 800, letterSpacing: "-0.05em" }}>{s.n}</text>
      </svg>
      <Eyebrow dark={dark} className="mt-6">{`Step ${s.n} · ${s.name}`}</Eyebrow>
      <h3 className={cx("display mt-4 max-w-[17ch] text-balance text-[32px] leading-[1.08] md:text-[42px]", dark ? "text-cream" : "text-black")}><Painted text={s.title} mark={s.mark} dark={dark} /></h3>
      <p className={cx("mt-5 max-w-[34rem] text-[17px] leading-8", dark ? "text-cream/85" : "text-cream-muted")}>{s.body}</p>
      <p className={cx("mt-6 max-w-[34rem] border-l-[3px] py-1 pl-4 text-[15px] leading-7", dark ? "border-sage text-cream" : "border-olive text-black")}>
        <span className={cx("mb-0.5 block text-xs font-semibold uppercase tracking-[0.14em]", dark ? "text-sage" : "text-olive")}>Example</span>
        {s.example}
      </p>
      <ul className="mt-6 grid max-w-[34rem] gap-2.5 sm:grid-cols-2">
        {s.details.map((d) => (
          <li key={d} className={cx("flex gap-2.5 text-[14.5px] leading-6", dark ? "text-cream" : "text-black")}>
            <span aria-hidden className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", dark ? "bg-cream text-olive" : "bg-sage-light text-olive-dark")}><Check size={12} strokeWidth={3} /></span>
            {d}
          </li>
        ))}
      </ul>
      <div className="mt-8"><Underlink dark={dark} href={s.link.app ? href(s.link.path) : s.link.path}>{s.link.label}</Underlink></div>
    </div>
  );
}

/* ------------------------------------------------------------------ step screens */

function StartScreen() {
  const suggestions: [ReactNode, string, string][] = [
    [<Building2 key="b" size={14} />, "Logistics companies in Dubai", "Companies"],
    [<UserRound key="u" size={14} />, "Logistics operations managers", "People"],
    [<Store key="s" size={14} />, "Warehouses in Jebel Ali", "Local businesses"],
  ];
  return (
    <AppWindow section="Search" label="Example: starting a search for logistics and choosing what kind of record to find (fictional).">
      <div className="p-5">
        <p className="text-[12px] font-semibold text-cream-muted">Looking for</p>
        <ul className="mt-2 inline-flex rounded-xl bg-cream p-1" aria-label="Record type">
          {["Companies", "People", "Local businesses"].map((t, i) => (
            <li key={t} className={cx("rounded-lg px-3.5 py-1.5 text-[13px] font-semibold", i === 0 ? "bg-white text-black shadow-[0_1px_3px_rgb(48_52_45/0.18)]" : "text-cream-muted")}>{t}{i === 0 && <span className="sr-only"> (selected)</span>}</li>
          ))}
        </ul>
        <div className="mt-4"><SearchBox value="logistics" /></div>
        <div className="mt-2 overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_16px_30px_-20px_rgb(48_52_45/0.5)]">
          <p className="flex items-center gap-1.5 border-b border-black/[0.07] px-3.5 py-2 text-[11px] font-semibold text-cream-muted"><Sparkles size={12} aria-hidden className="text-olive" />Suggested searches</p>
          <ul>
            {suggestions.map(([icon, t, kind], i) => (
              <li key={t} className={cx("flex items-center gap-2.5 px-3.5 py-2.5 text-[13px]", i === 0 && "bg-sage-faint")}>
                <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-sage text-olive-dark">{icon}</span>
                <span className="min-w-0 flex-1 truncate font-semibold text-black">{t}</span>
                <span className="text-[11px] text-cream-muted">{kind}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold text-cream-muted">Location</p>
            <p className="mt-1.5 flex flex-wrap gap-1.5">{["Dubai", "Abu Dhabi", "Sharjah", "Ras Al Khaimah"].map((e, i) => <span key={e} className={cx("rounded-full px-2.5 py-1 text-[11.5px] font-semibold", i === 0 ? "bg-olive text-cream" : "border border-black/10 text-black")}>{e}</span>)}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-cream-muted">Industry</p>
            <p className="mt-1.5 flex flex-wrap gap-1.5">{["Logistics", "Construction", "Hospitality"].map((e, i) => <span key={e} className={cx("rounded-full px-2.5 py-1 text-[11.5px] font-semibold", i === 0 ? "bg-olive text-cream" : "border border-black/10 text-black")}>{e}</span>)}</p>
          </div>
        </div>
      </div>
    </AppWindow>
  );
}

function FilterScreen() {
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] sm:items-start">
      <AppWindow section="Local businesses · Filters" label="Example: local business filters for dental clinics in three Sharjah areas with Instagram and no website (fictional).">
        <div className="space-y-0 p-4">
          <FacetBlock f={{ title: "Category", options: [["Dental clinic", true], ["Medical centre", false]] }} />
          <FacetBlock f={{ title: "Area · Sharjah", options: [["Al Majaz", true], ["Al Nahda", true], ["Al Khan", true], ["Muwaileh", false]] }} />
          <div className="border-t border-black/[0.07] py-2.5">
            <p className="text-[11.5px] font-semibold text-black">Has</p>
            <p className="mt-1.5 flex flex-wrap gap-1.5"><Chip label="Has" value="Instagram" /></p>
            <p className="mt-2.5 text-[11.5px] font-semibold text-black">Doesn&apos;t have</p>
            <p className="mt-1.5 flex flex-wrap gap-1.5"><Chip label="Doesn't have" value="Website" exclude /></p>
          </div>
          <div className="border-t border-black/[0.07] pt-2.5">
            <p className="text-[11.5px] font-semibold text-black">Rating &amp; reviews</p>
            <p className="mt-1.5 flex gap-1.5">{["3.5+", "4.0+", "4.5+"].map((r) => <span key={r} className={cx("rounded-full px-2.5 py-1 text-[11.5px] font-semibold", r === "4.0+" ? "bg-olive text-cream" : "border border-black/10")}>{r}</span>)}</p>
          </div>
        </div>
      </AppWindow>
      <AppWindow section="People · Filters" label="Example: people filters with exact job titles, seniority, function and an employer technology (fictional).">
        <div className="p-4">
          <p className="text-[11.5px] font-semibold text-black">Job titles <span className="font-normal text-cream-muted">· matched exactly</span></p>
          <p className="mt-1.5 flex flex-wrap gap-1">{["Head of Procurement", "Procurement Director"].map((t) => <span key={t} className="rounded-md bg-olive px-2 py-1 text-[11px] font-semibold text-cream">{t}</span>)}</p>
          <div className="mt-3 border-t border-black/[0.07] pt-2.5">
            <FacetBlock f={{ title: "Seniority", options: [["Head", true], ["Director", true], ["Manager", false]] }} />
            <FacetBlock f={{ title: "Job function", options: [["Procurement", true], ["Operations", false]] }} />
          </div>
          <p className="mt-1 text-[11.5px] font-semibold text-black">Technologies</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5"><Chip label="Uses" value="Salesforce" /><Chip label="Industry" value="Real estate" exclude /></p>
        </div>
      </AppWindow>
    </div>
  );
}

function Pin({ n }: { n: string }) {
  return <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-full bg-black text-[10px] font-bold text-cream ring-2 ring-white">{n}</span>;
}

function PreviewScreen() {
  const legend = [
    ["1", "Visible", "Profile details. Free to read."],
    ["2", "Hidden", "Contact values. Only after a reveal."],
    ["3", "On file", "Whether each channel exists."],
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-center">
      <AppWindow section="Person" label="Example: a person's profile with visible details, hidden contact values and on-file indicators (fictional).">
        <div className="grid sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="relative border-b border-black/[0.08] p-5 sm:border-b-0 sm:border-r">
            <span className="absolute right-4 top-4"><Pin n="1" /></span>
            <div className="flex items-center gap-3">
              <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-olive text-base font-bold text-cream">N</span>
              <span>
                <span className="block text-[16px] font-bold text-black">Noura K.</span>
                <span className="block text-[12.5px] text-cream-muted">Head of Procurement</span>
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[12.5px]">
              {[["Company", "Saadiyat Build Co."], ["Industry", "Construction"], ["Seniority", "Head"], ["Job function", "Procurement"], ["Location", "Abu Dhabi"], ["Company size", "201-500 employees"]].map(([k, v]) => (
                <div key={k}><dt className="text-[11px] font-semibold text-cream-muted">{k}</dt><dd className="font-medium text-black">{v}</dd></div>
              ))}
            </dl>
            <span className="mt-4 inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 text-[12px] font-semibold text-black"><ListPlus size={13} aria-hidden />Save to list</span>
          </div>
          <div className="p-5">
            <p className="text-[11px] font-semibold text-cream-muted">Contact details</p>
            <ul className="mt-2 space-y-2.5">
              {[["Work email", true], ["Direct phone", true], ["LinkedIn", false]].map(([k, mask], i) => (
                <li key={k as string} className="rounded-xl border border-black/[0.08] p-3">
                  <p className="flex items-center justify-between text-[12.5px] font-semibold text-black">{k}{i === 0 && <span className="flex gap-1"><Pin n="2" /><Pin n="3" /></span>}</p>
                  <p className="mt-2 flex items-center justify-between gap-2">
                    {mask ? (
                      <span className="flex items-center gap-1.5 text-[12px] text-cream-muted"><EyeOff size={13} aria-hidden /><span aria-hidden className="h-2.5 w-24 rounded-full bg-black/10" /><span className="sr-only">Value hidden</span></span>
                    ) : (
                      <span className="text-[12px] text-cream-muted">Profile on file</span>
                    )}
                    <OnFile on what={(k as string).toLowerCase()} />
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11.5px] leading-5 text-cream-muted">Reveal costs credits. Looking costs nothing.</p>
          </div>
        </div>
      </AppWindow>
      <ol className="space-y-4" aria-label="What the screen shows">
        {legend.map(([n, t, d]) => (
          <li key={n} className="flex gap-3">
            <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-cream text-[12px] font-bold text-olive">{n}</span>
            <span><span className="block text-[15px] font-semibold text-cream">{t}</span><span className="block text-[14px] leading-6 text-cream/80">{d}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PurchaseScreen() {
  const quote: [string, string][] = [["Records selected", "12"], ["New details to unlock", "10"], ["Already unlocked here (free)", "2"], ["Not available (never charged)", "0"]];
  return (
    <div className="relative">
      <AppWindow section="Export people" label="Example: exporting selected people with emails only, and the quote shown before confirming (fictional).">
        <div className="grid sm:grid-cols-2">
          <div className="space-y-4 border-b border-black/[0.08] p-5 sm:border-b-0 sm:border-r">
            <fieldset>
              <legend className="text-[12px] font-semibold text-black">Records</legend>
              <p className="mt-2 flex items-center gap-2 text-[12.5px] text-black"><span aria-hidden className="flex size-4 items-center justify-center rounded-full border-[5px] border-olive" />Selected records (12)</p>
              <p className="mt-1.5 flex items-center gap-2 text-[12.5px] text-cream-muted"><span aria-hidden className="size-4 rounded-full border border-black/25" />All matching records</p>
            </fieldset>
            <fieldset>
              <legend className="text-[12px] font-semibold text-black">Contact details to include</legend>
              <p className="mt-2 flex items-center gap-2 text-[12.5px] text-black"><Box on />Emails<span className="sr-only"> (selected)</span></p>
              <p className="mt-1.5 flex items-center gap-2 text-[12.5px] text-black"><Box on={false} />Direct phones</p>
              <p className="mt-2 text-[11.5px] leading-5 text-cream-muted">Names, titles, companies and locations are always included.</p>
            </fieldset>
            <fieldset>
              <legend className="text-[12px] font-semibold text-black">Export to</legend>
              <p className="mt-2 flex items-start gap-2 text-[12.5px] text-black"><span aria-hidden className="mt-0.5 flex size-4 shrink-0 rounded-full border-[5px] border-olive" /><span>CSV file<span className="block text-[11.5px] text-cream-muted">Downloads now. Download again free for 7 days.</span></span></p>
            </fieldset>
          </div>
          <div className="flex flex-col p-5">
            <p className="text-[12px] font-semibold text-black">Before you confirm</p>
            <dl className="mt-2 divide-y divide-black/[0.07] rounded-xl border border-black/[0.08]">
              {quote.map(([k, v]) => <div key={k} className="flex items-center justify-between px-3.5 py-2 text-[12.5px]"><dt className="text-cream-muted">{k}</dt><dd className="font-semibold tabular-nums text-black">{v}</dd></div>)}
            </dl>
            <div className="mt-3 rounded-xl bg-sage-faint px-3.5 py-3">
              <p className="text-[11px] font-semibold text-olive-dark">Cost</p>
              <p className="mt-0.5 text-[14px] font-semibold text-black">Shown here, in credits, before you confirm</p>
              <p className="mt-1 text-[11px] leading-4 text-cream-muted">Credit prices are published when purchases open.</p>
            </div>
            <div className="mt-auto flex justify-end gap-2 pt-4">
              <span className="rounded-full border border-black/15 px-3.5 py-1.5 text-[12px] font-semibold text-black">Cancel</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-olive px-3.5 py-1.5 text-[12px] font-semibold text-cream"><Download size={12} aria-hidden />Confirm and use credits</span>
            </div>
          </div>
        </div>
      </AppWindow>
      <div aria-hidden className="absolute left-6 top-full -mt-8 hidden w-56 rounded-2xl border border-black/10 bg-white p-2 shadow-[0_24px_40px_-24px_rgb(48_52_45/0.6)] md:block lg:-left-10">
        <p className="px-2 pb-1 pt-0.5 text-[11px] font-semibold text-cream-muted">Reveal for Rashid M.</p>
        {["Email", "Phone", "Email and phone"].map((o, i) => <p key={o} className={cx("flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] font-semibold text-black", i === 0 && "bg-sage-faint")}><Lock size={12} className="text-olive" />{o}</p>)}
      </div>
    </div>
  );
}

function ListsScreen() {
  const lists: [string, string, string, string, string][] = [
    ["Abu Dhabi construction · procurement", "People", "18", "You", "Shared"],
    ["Sharjah clinics, no website", "Local businesses", "24", "Dana T.", "Shared"],
    ["Logistics accounts", "Companies", "31", "You", "Only you"],
  ];
  const leads: [string, string, string][] = [["Rashid M.", "Gulfstone Contracting", "Meeting"], ["Noura K.", "Saadiyat Build Co.", "Contacted"], ["Imran S.", "Delma Infrastructure", "New"]];
  return (
    <div>
      <AppWindow section="Saved lists" label="Example: a workspace's saved lists, shared with the team, for each record type (fictional).">
        <ul className="flex gap-1 border-b border-black/[0.08] px-4 pt-2" aria-label="Show">
          {["All lists", "My lists", "Shared with me"].map((t, i) => <li key={t} className={cx("px-2.5 py-2 text-[12.5px] font-semibold", i === 0 ? "border-b-2 border-olive text-black" : "text-cream-muted")}>{t}</li>)}
        </ul>
        <ul className="divide-y divide-black/[0.06]">
          {lists.map(([name, kind, n, owner, share], i) => (
            <li key={name} className={cx("flex items-center gap-3 px-4 py-3", i === 0 && "bg-sage-faint")}>
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sage text-olive-dark">{kind === "People" ? <UserRound size={15} /> : kind === "Companies" ? <Building2 size={15} /> : <Store size={15} />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-black">{name}</span>
                <span className="block truncate text-[11.5px] text-cream-muted">{kind} · {n} records · {owner}</span>
              </span>
              <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", share === "Shared" ? "bg-black text-cream" : "border border-black/15 text-cream-muted")}>{share}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-black/[0.08] bg-[#FBF8F2] px-4 py-3">
          <p className="text-[11px] font-semibold text-cream-muted">Abu Dhabi construction · procurement</p>
          <ul className="mt-2 space-y-1.5">
            {leads.map(([n, c, st]) => (
              <li key={n} className="flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-1.5 text-[12.5px]">
                <Monogram name={n} round />
                <span className="min-w-0 flex-1 truncate"><span className="font-semibold text-black">{n}</span> <span className="text-cream-muted">· {c}</span></span>
                <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", st === "Meeting" ? "bg-olive text-cream" : st === "Contacted" ? "bg-sage text-olive-dark" : "border border-black/15 text-black")}>{st}</span>
              </li>
            ))}
          </ul>
        </div>
      </AppWindow>
      <div className="relative z-10 ml-auto mt-4 w-full sm:w-[78%]">
      <AppWindow section="Team and credits" label="Example: members, their roles and monthly credit limits, and the credit history (fictional).">
        <ul className="divide-y divide-black/[0.06]">
          {[["You", "Owner", "No limit"], ["Dana T.", "Admin", "Monthly limit set"], ["Karim A.", "Member", "Monthly limit set"]].map(([n, role, lim]) => (
            <li key={n} className="flex items-center gap-2.5 px-4 py-2.5 text-[12.5px]">
              <Monogram name={n} round />
              <span className="min-w-0 flex-1"><span className="block font-semibold text-black">{n}</span><span className="block text-[11px] text-cream-muted">{lim}</span></span>
              <span className="rounded-full border border-black/15 px-2 py-0.5 text-[11px] font-semibold text-black">{role}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-black/[0.08] px-4 py-3">
          <p className="text-[11px] font-semibold text-cream-muted">Credit history · Transactions</p>
          <ul className="mt-2 space-y-1.5 text-[12px]">
            {[["Today", "Export (CSV)", "People"], ["Yesterday", "Revealed email", "People"], ["Mon", "Revealed phone", "Local businesses"]].map(([w, what, prod]) => (
              <li key={what} className="flex items-center justify-between gap-3"><span className="w-16 shrink-0 text-cream-muted">{w}</span><span className="min-w-0 flex-1 truncate font-medium text-black">{what}</span><span className="text-cream-muted">{prod}</span></li>
            ))}
          </ul>
        </div>
      </AppWindow>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ section */

export function HowItWorks({ href, signUp }: { href: (path: string) => string; signUp: string }) {
  const [s1, s2, s3, s4, s5] = WALKTHROUGH;
  return (
    <div id="how" className="scroll-mt-20">
      <section aria-labelledby="how-title" className="bg-cream py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-end")}>
          <div>
            <Eyebrow>How UAEGTM works</Eyebrow>
            <h2 id="how-title" className={cx(H2, "mt-5 max-w-[18ch] text-balance")}>From &lsquo;who should we target?&rsquo; to <Mark>&lsquo;here&rsquo;s the list.&rsquo;</Mark></h2>
          </div>
          <p className="max-w-[30rem] text-[17px] leading-8 text-cream-muted lg:pb-2">A practical look at how you research the UAE market, narrow down your audience and decide which records are worth paying for.</p>
        </div>
        <div className={cx(WRAP, "mt-12")}>
        <ol className="grid gap-px overflow-hidden rounded-2xl border border-black/10 bg-black/10 sm:grid-cols-5" aria-label="The five steps">
          {WALKTHROUGH.map((s) => (
            <li key={s.n}><a href={`#step-${s.n}`} className="flex h-full flex-col gap-1 bg-cream px-4 py-3 transition-colors hover:bg-white"><span className="text-xs font-bold text-olive">{s.n}</span><span className="text-[14px] font-semibold leading-5 text-black">{s.name}</span></a></li>
          ))}
        </ol>
        </div>
      </section>

      <section id="step-01" className="scroll-mt-20 bg-cream pb-24 md:pb-32">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16")}>
          <StepText s={s1} tone="cream" href={href} />
          <StartScreen />
        </div>
      </section>

      <section id="step-02" className="scroll-mt-20 bg-white py-24 md:py-32">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-16")}>
          <div className="min-w-0 lg:order-1"><FilterScreen /></div>
          <div className="lg:order-2"><StepText s={s2} tone="white" href={href} /></div>
        </div>
      </section>

      <section id="step-03" className="scroll-mt-20 bg-olive py-24 text-cream md:py-32">
        <div className={WRAP}>
          <StepText s={s3} tone="olive" href={href} />
          <div className="mt-14"><PreviewScreen /></div>
        </div>
      </section>

      <section id="step-04" className="scroll-mt-20 bg-cream py-24 md:py-32">
        <div className={cx(WRAP, "grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16")}>
          <StepText s={s4} tone="cream" href={href} />
          <div className="min-w-0 md:pb-24"><PurchaseScreen /></div>
        </div>
      </section>

      <section id="step-05" className="scroll-mt-20 bg-white py-24 md:py-32">
        <div className={WRAP}>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
            <div className="min-w-0 lg:order-1"><ListsScreen /></div>
            <div className="lg:order-2"><StepText s={s5} tone="white" href={href} /></div>
          </div>
          <div className="mt-20 flex flex-col items-start justify-between gap-6 rounded-[28px] bg-black px-7 py-10 text-cream md:flex-row md:items-center md:px-12">
            <h3 className="display max-w-[20ch] text-[30px] leading-tight md:text-[38px]">Ready to build your first <Mark dark>UAE prospect list?</Mark></h3>
            <a href={signUp} className="pill pill-sage pill-lg shrink-0">Explore the Database<ArrowRight size={17} aria-hidden /></a>
          </div>
        </div>
      </section>
    </div>
  );
}
