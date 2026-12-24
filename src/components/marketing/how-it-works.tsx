// "How UAEGTM works" on the homepage (C-110, rebuilt C-112): five short steps, each a headline, one line,
// three details and a button, beside the app page that step happens on (app-style page header, the app's
// own wording). Alternating cream and white surfaces, step 03 on Olive Forest. Fictional records; contact
// values are never shown; no credit prices while those are test values (O-03). Text: WALKTHROUGH, home.ts.
import { ArrowRight, Building2, Check, Download, ListChecks, Lock, Search, Sparkles, Store, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";
import { Handles, type HandleKey } from "@/components/search/handles";
import { WALKTHROUGH, type WalkStep } from "@/lib/marketing/home";
import { AppPage, Box, Chip, Monogram } from "./app-screen";
import { DemoTag, Eyebrow, H2, Mark, Painted, WRAP } from "./kit";

type Tone = "cream" | "white" | "olive";

function StepText({ s, tone, href, home }: { s: WalkStep; tone: Tone; href: (p: string) => string; home: boolean }) {
  const dark = tone === "olive";
  return (
    <div className="min-w-0">
      <p className={cx("inline-flex items-center gap-2 text-[13px] font-semibold", dark ? "text-cream/85" : "text-olive")}>
        <span className={cx("flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[12px] font-bold", dark ? "bg-cream text-olive" : "bg-olive text-cream")}>{s.n}</span>
        {s.name}
      </p>
      <h3 className={cx("display mt-4 max-w-[16ch] text-balance text-[32px] leading-[1.08] md:text-[40px]", dark ? "text-cream" : "text-black")}><Painted text={s.title} mark={s.mark} dark={dark} /></h3>
      <p className={cx("mt-4 max-w-[28rem] text-[17px] leading-7", dark ? "text-cream/85" : "text-cream-muted")}>{s.body}</p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {s.details.map((d) => (
          <li key={d} className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold", dark ? "bg-white/10 text-cream" : "border border-black/10 bg-white text-black")}>
            <Check size={13} strokeWidth={3} aria-hidden className={dark ? "text-sage" : "text-olive"} />{d}
          </li>
        ))}
      </ul>
      <a href={s.link.app ? href(s.link.path) : !home && s.link.path.startsWith("#") ? `/${s.link.path}` : s.link.path} className={cx("pill pill-lg mt-7", dark ? "pill-sage" : "pill-olive")}>
        {s.link.label}<ArrowRight size={17} aria-hidden />
      </a>
    </div>
  );
}

/* ------------------------------------------------------------------ the app pages, one per step */

function SearchPage() {
  const suggestions: [ReactNode, string, string][] = [
    [<Building2 key="b" size={14} />, "Logistics companies in Dubai", "Companies"],
    [<UserRound key="u" size={14} />, "Logistics operations managers", "People"],
    [<Store key="s" size={14} />, "Warehouses in Jebel Ali", "Local businesses"],
  ];
  return (
    <AppPage icon={<Search size={19} />} title="Search" label="Example: choosing a record type and typing a first search (fictional).">
      <div className="p-5">
        <ul className="inline-flex rounded-xl bg-cream p-1" aria-label="Record type">
          {["Companies", "People", "Local businesses"].map((t, i) => (
            <li key={t} className={cx("rounded-lg px-3.5 py-1.5 text-[13px] font-semibold", i === 0 ? "bg-white shadow-[0_1px_3px_rgb(48_52_45/0.18)]" : "text-cream-muted")}>{t}{i === 0 && <span className="sr-only"> (selected)</span>}</li>
          ))}
        </ul>
        <p className="mt-4 flex h-11 items-center gap-2.5 rounded-xl border border-black/15 px-3.5 text-[15px] ring-4 ring-olive/10"><Search size={16} aria-hidden className="text-olive" />logistics</p>
        <div className="mt-2 overflow-hidden rounded-xl border border-black/10">
          <p className="flex items-center gap-1.5 border-b border-black/[0.07] bg-[#FBF8F2] px-3.5 py-2 text-[11.5px] font-semibold text-cream-muted"><Sparkles size={12} aria-hidden className="text-olive" />Suggested searches</p>
          <ul className="divide-y divide-black/[0.06]">
            {suggestions.map(([icon, t, kind], i) => (
              <li key={t} className={cx("flex items-center gap-3 px-3.5 py-3 text-[13.5px]", i === 0 && "bg-sage-faint")}>
                <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-sage text-olive-dark">{icon}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{t}</span>
                <span className="text-[12px] text-cream-muted">{kind}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppPage>
  );
}

function FilterPage() {
  const rows: [string, string, HandleKey[]][] = [["Pearl Smile Dental", "Al Majaz", ["instagram", "whatsapp"]], ["Al Khan Family Dental", "Al Khan", ["instagram"]], ["Nahda Bright Smiles", "Al Nahda", ["instagram", "facebook"]]];
  return (
    <AppPage icon={<Store size={19} />} title="Find local businesses" label="Example: dental clinics in three Sharjah areas with Instagram and no website (fictional).">
      <div className="grid sm:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="border-b border-black/[0.08] bg-[#FBF8F2] p-4 sm:border-b-0 sm:border-r">
          <p className="text-[12px] font-bold">Active filters</p>
          <p className="mt-2 flex flex-wrap gap-1.5">
            <Chip label="Category" value="Dental clinic" />
            <Chip label="Area" value="Al Majaz +2" />
            <Chip label="Has" value="Instagram" />
            <Chip label="Doesn't have" value="Website" exclude />
            <Chip label="Rating" value="4.0+" />
          </p>
        </div>
        <ul className="divide-y divide-black/[0.06]">
          {rows.map(([n, area, h]) => (
            <li key={n} className="flex items-center gap-3 px-4 py-3.5">
              <Monogram name={n} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{n}</span><span className="block text-[12px] text-cream-muted">Dental clinic · {area}, Sharjah</span></span>
              <span className="hidden rounded-full border border-dashed border-black/30 px-2 py-0.5 text-[11px] font-semibold sm:inline">No website</span>
              <Handles items={h} />
            </li>
          ))}
        </ul>
      </div>
    </AppPage>
  );
}

function ProfilePage() {
  return (
    <AppPage icon={<UserRound size={19} />} title="Noura K." label="Example: a person's profile with free details and hidden contact values (fictional)." action={<span className="flex items-center gap-2"><DemoTag className="hidden sm:inline-flex" /><span className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1 text-[12px] font-semibold"><ListChecks size={13} aria-hidden />Save to list</span></span>}>
      <div className="grid sm:grid-cols-2">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-black/[0.08] p-5 sm:border-b-0 sm:border-r">
          {[["Job title", "Head of Procurement"], ["Seniority", "Head"], ["Company", "Saadiyat Build Co."], ["Industry", "Construction"], ["Location", "Abu Dhabi"], ["Company size", "201-500 employees"]].map(([k, v]) => (
            <div key={k}><dt className="text-[11px] font-semibold text-cream-muted">{k}</dt><dd className="text-[13px] font-medium">{v}</dd></div>
          ))}
        </dl>
        <ul className="space-y-2 p-5">
          {([["Work email", true], ["Direct phone", true], ["LinkedIn", false]] as const).map(([k, reveal]) => (
            <li key={k} className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.08] px-3.5 py-3">
              <span>
                <span className="block text-[13px] font-semibold">{k}</span>
                <span className="block text-[11.5px] text-cream-muted">{reveal ? "On file · hidden" : "Profile on file"}</span>
              </span>
              {reveal ? <span className="inline-flex items-center gap-1 rounded-lg border border-olive/25 bg-sage-faint px-2.5 py-1 text-[11.5px] font-semibold text-olive-dark"><Lock size={11} aria-hidden />Reveal</span> : <Handles items={["linkedin"]} />}
            </li>
          ))}
        </ul>
      </div>
    </AppPage>
  );
}

function ExportPage() {
  const quote: [string, string][] = [["Records selected", "12"], ["New details to unlock", "10"], ["Already unlocked here (free)", "2"], ["Not available (never charged)", "0"]];
  return (
    <AppPage icon={<Download size={19} />} title="Export people" label="Example: exporting selected people with emails only, and the quote shown before confirming (fictional).">
      <div className="grid sm:grid-cols-2">
        <div className="space-y-4 border-b border-black/[0.08] p-5 sm:border-b-0 sm:border-r">
          <div>
            <p className="text-[12px] font-bold">Contact details to include</p>
            <p className="mt-2 flex items-center gap-2 text-[13px]"><Box on />Emails<span className="sr-only"> (selected)</span></p>
            <p className="mt-1.5 flex items-center gap-2 text-[13px]"><Box on={false} />Direct phones</p>
          </div>
          <div>
            <p className="text-[12px] font-bold">Export to</p>
            <p className="mt-2 flex items-center gap-2 text-[13px]"><span aria-hidden className="size-4 rounded-full border-[5px] border-olive" />CSV file</p>
          </div>
        </div>
        <div className="p-5">
          <dl className="divide-y divide-black/[0.07] rounded-xl border border-black/[0.08]">
            {quote.map(([k, v]) => <div key={k} className="flex items-center justify-between px-3.5 py-2 text-[12.5px]"><dt className="text-cream-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
          </dl>
          <p className="mt-3 rounded-xl bg-sage-faint px-3.5 py-2.5 text-[12.5px] font-semibold text-olive-dark">Shown here, in credits, before you confirm</p>
          <p className="mt-3 flex justify-end"><span className="inline-flex items-center gap-1.5 rounded-full bg-olive px-3.5 py-1.5 text-[12px] font-semibold text-cream">Confirm and use credits</span></p>
        </div>
      </div>
    </AppPage>
  );
}

function ListsPage() {
  const lists: [string, string, string][] = [["Abu Dhabi construction · procurement", "People", "Shared"], ["Sharjah clinics, no website", "Local businesses", "Shared"], ["Logistics accounts", "Companies", "Only you"]];
  const leads: [string, string][] = [["Rashid M.", "Meeting"], ["Noura K.", "Contacted"], ["Imran S.", "New"]];
  return (
    <AppPage icon={<ListChecks size={19} />} title="Saved lists" label="Example: a workspace's shared lists and lead statuses (fictional).">
      <ul className="flex gap-1 border-b border-black/[0.08] px-5" aria-label="Show">
        {["All lists", "My lists", "Shared with me"].map((t, i) => <li key={t} className={cx("px-2.5 py-2.5 text-[12.5px] font-semibold", i === 0 ? "border-b-2 border-olive" : "text-cream-muted")}>{t}</li>)}
      </ul>
      <div className="grid sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <ul className="divide-y divide-black/[0.06] border-b border-black/[0.08] sm:border-b-0 sm:border-r">
          {lists.map(([name, kind, share], i) => (
            <li key={name} className={cx("flex items-center gap-3 px-5 py-3", i === 0 && "bg-sage-faint")}>
              <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{name}</span><span className="block text-[12px] text-cream-muted">{kind}</span></span>
              <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", share === "Shared" ? "bg-black text-cream" : "border border-black/15 text-cream-muted")}>{share}</span>
            </li>
          ))}
        </ul>
        <ul className="space-y-1.5 p-4">
          {leads.map(([n, st]) => (
            <li key={n} className="flex items-center gap-2.5 rounded-lg bg-[#FBF8F2] px-3 py-2 text-[12.5px]">
              <Monogram name={n} round />
              <span className="flex-1 font-semibold">{n}</span>
              <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", st === "Meeting" ? "bg-olive text-cream" : st === "Contacted" ? "bg-sage text-olive-dark" : "border border-black/15")}>{st}</span>
            </li>
          ))}
        </ul>
      </div>
    </AppPage>
  );
}

const SCREENS = [SearchPage, FilterPage, ProfilePage, ExportPage, ListsPage];
const TONES: Tone[] = ["cream", "white", "olive", "cream", "white"];
const SURFACE: Record<Tone, string> = { cream: "bg-cream", white: "bg-white", olive: "bg-olive text-cream" };

/* ------------------------------------------------------------------ section */

/** `title` gives other pages their own heading (industry pages, C-118); `home` keeps homepage anchors on the page. */
export function HowItWorks({ href, signUp, title, home = true }: { href: (path: string) => string; signUp: string; title?: ReactNode; home?: boolean }) {
  return (
    <div id="how" className="scroll-mt-20">
      <section aria-labelledby="how-title" className="bg-cream pb-6 pt-20 md:pt-28">
        <div className={cx(WRAP, "grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-end")}>
          <div>
            <Eyebrow>How UAEGTM works</Eyebrow>
            <h2 id="how-title" className={cx(H2, "mt-5 max-w-[18ch] text-balance")}>{title ?? <>From &lsquo;who should we target?&rsquo; to <Mark>&lsquo;here&rsquo;s the list.&rsquo;</Mark></>}</h2>
          </div>
          <p className="max-w-[28rem] text-[17px] leading-8 text-cream-muted lg:pb-2">Five steps, and you only pay at step four, for the records you choose.</p>
        </div>
        <div className={cx(WRAP, "mt-10")}>
          {home ? (
            <ol className="grid gap-2 sm:grid-cols-5" aria-label="The five steps">
              {WALKTHROUGH.map((s) => (
                <li key={s.n}>
                  <a href={`#step-${s.n}`} className="flex h-full items-center gap-2.5 rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-[13.5px] font-semibold leading-5 transition-colors hover:border-olive">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-olive text-[11px] font-bold text-cream">{s.n}</span>{s.name}
                  </a>
                </li>
              ))}
            </ol>
          ) : (
            // Industry and professional pages (C-125): the same five steps on thin lines.
            <ol className="grid border-t border-black/15 sm:grid-cols-5" aria-label="The five steps">
              {WALKTHROUGH.map((s, i) => (
                <li key={s.n} className={cx("border-b border-black/15 sm:border-b-0", i > 0 && "sm:border-l")}>
                  <a href={`#step-${s.n}`} className="group -mt-px flex h-full flex-col gap-1.5 border-t-2 border-transparent px-1 py-4 transition-colors hover:border-olive sm:px-4">
                    <span className="font-mono text-[12.5px] tabular-nums text-olive">{s.n}</span>
                    <span className="text-[15px] font-semibold leading-5 text-black">{s.name}</span>
                  </a>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {WALKTHROUGH.map((s, i) => {
        const Screen = SCREENS[i];
        const tone = TONES[i];
        const flip = i % 2 === 1;
        return (
          <section key={s.n} id={`step-${s.n}`} className={cx("scroll-mt-20 py-16 md:py-24", SURFACE[tone])}>
            <div className={cx(WRAP, "grid gap-10 lg:items-center lg:gap-16", flip ? "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]" : "lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]")}>
              <div className={cx(flip && "lg:order-2")}><StepText s={s} tone={tone} href={href} home={home} /></div>
              <div className={cx("min-w-0", flip && "lg:order-1")}><Screen /></div>
            </div>
          </section>
        );
      })}

      <section className="bg-cream py-16 md:py-20">
        <div className={cx(WRAP, "flex flex-col items-start justify-between gap-6 rounded-[28px] bg-black px-7 py-10 text-cream md:flex-row md:items-center md:px-12")}>
          <h3 className="display max-w-[20ch] text-[30px] leading-tight md:text-[38px]">Ready to build your first <Mark dark>UAE prospect list?</Mark></h3>
          <a href={signUp} className="pill pill-sage pill-lg shrink-0">Explore the Database<ArrowRight size={17} aria-hidden /></a>
        </div>
      </section>
    </div>
  );
}
