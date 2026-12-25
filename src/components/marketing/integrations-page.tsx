// Integrations (/integrations) and MCP & AI assistants (/mcp), founder brief 2026-12-25. Two layouts of their
// own on the shared website kit. Every status comes from src/lib/marketing/integrations.ts (audited against the
// code). No third-party logos are reproduced: integrations are shown by name, in UAEGTM's own tiles. Nothing
// here is a connect button: what isn't live says so, and the MCP server address isn't published until it is.
import { ArrowRight, ArrowUpRight, Bell, Check, CircleSlash, Download, FileSpreadsheet, KeyRound, Link2, ListChecks, Lock, MessageSquare, Plug, Search, Settings2, ShieldCheck, Sparkles, UserRound, Workflow } from "lucide-react";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import { CATEGORIES, INTEGRATION_FAQS, INTEGRATIONS, MCP_FAQS, MCP_PROMPTS, MCP_TOOLS, SHEETS_STEPS, STATUS_LABEL, type Status } from "@/lib/marketing/integrations";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const TONE: Record<Status, string> = {
  available: "bg-olive text-cream",
  built_in: "bg-sage text-olive-dark",
  in_development: "border border-dashed border-olive/50 text-olive-dark",
  planned: "border border-black/15 text-black/75",
};
function StatusPill({ s, className }: { s: Status; className?: string }) {
  return <span className={cx("inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold", TONE[s], className)}>{STATUS_LABEL[s]}</span>;
}
/** A name tile in UAEGTM's own style (no third-party logos are reproduced). */
function NameTile({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return <span aria-hidden className={cx("flex shrink-0 items-center justify-center rounded-xl border border-black/10 bg-white font-bold text-olive", size === "lg" ? "size-14 text-[20px]" : "size-10 text-[15px]")}>{name === "CSV export" ? <Download size={size === "lg" ? 22 : 17} /> : name.slice(0, 1)}</span>;
}
function Closing({ title, mark, line, a, b }: { title: string; mark: string; line: string; a: [string, string]; b: [string, string] }) {
  return (
    <section aria-labelledby="final-title" className="bg-black text-cream">
      <div className={cx(WRAP, "py-24 text-center md:py-28")}>
        <h2 id="final-title" className="display mx-auto max-w-[17ch] text-[40px] md:text-[60px]"><Painted text={title} mark={mark} dark /></h2>
        <p className="mx-auto mt-6 max-w-[34rem] text-[17px] leading-8 text-cream/80">{line}</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <a href={a[1]} className="pill pill-sage pill-lg">{a[0]}<ArrowRight size={17} aria-hidden /></a>
          <a href={b[1]} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10">{b[0]}</a>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Integrations */

export function IntegrationsPage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const copy = copyFor("integrations");
  const signUp = `${app}/sign-up`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Integrations", url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(INTEGRATION_FAQS)} />

      {/* 1. Editorial hero: the headline beside UAEGTM's own export and integrations screens */}
      <section className="pb-20 pt-10 md:pb-28 md:pt-14">
        <div className={WRAP}>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Integrations" }]} />
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-14">
            <div>
              <h1 className="display max-w-[15ch] text-[42px] leading-[1.02] text-black sm:text-[54px] lg:text-[62px]"><Painted text={copy.h1} mark="connected to your workflow." /></h1>
              <p className="mt-6 max-w-[34rem] text-[18px] leading-8 text-black/85">{copy.tagline} Explore integrations that make prospecting, research and collaboration easier.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#directory" className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
                <a href={signUp} className="pill pill-light pill-lg">Create your UAEGTM account</a>
              </div>
            </div>
            <HubWindow />
          </div>
        </div>
      </section>

      {/* 2. Directory: one ruled row per integration, grouped by category */}
      <section id="directory" aria-labelledby="directory-title" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Integration directory</Eyebrow>
              <h2 id="directory-title" className={cx(H2, "mt-5 max-w-[15ch]")}>What connects <Mark>today, and next.</Mark></h2>
            </div>
            <ul aria-label="What each status means" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-black/80">
              <li className="flex items-center gap-2"><StatusPill s="available" />working for customers</li>
              <li className="flex items-center gap-2"><StatusPill s="built_in" />part of UAEGTM</li>
              <li className="flex items-center gap-2"><StatusPill s="in_development" />built, not yet switched on</li>
            </ul>
          </div>
          <div className="mt-12 border-t border-black/15">
            {CATEGORIES.map((cat) => (
              <div key={cat} className="grid gap-4 border-b border-black/15 py-8 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10">
                <h3 className="text-[14px] font-semibold text-olive">{cat}</h3>
                <ul className="space-y-6">
                  {INTEGRATIONS.filter((i) => i.category === cat).map((i) => (
                    <li key={i.key} className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start">
                      <NameTile name={i.name} />
                      <div>
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-[19px] font-semibold text-black">{i.name}</span><span className="text-[13px] text-cream-muted">{i.maker === "UAEGTM" ? "Native UAEGTM feature" : `by ${i.maker}`}</span></p>
                        <p className="mt-1 text-[15.5px] text-black/85">{i.line}</p>
                        <p className="mt-1 text-[14px] leading-6 text-cream-muted">{i.detail}</p>
                      </div>
                      <div className="flex items-center gap-4 sm:flex-col sm:items-end">
                        <StatusPill s={i.status} />
                        {i.href && <a href={i.href} className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-olive hover:underline">Learn more<ArrowUpRight size={14} aria-hidden /></a>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[13.5px] text-cream-muted">Product names belong to their owners and are used here only to say what UAEGTM connects to.</p>
        </div>
      </section>

      {/* 3. Google Sheets: the export flow as built, beside the spreadsheet it fills */}
      <section id="google-sheets" aria-labelledby="sheets-title" className="scroll-mt-24 bg-olive py-20 text-cream md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16")}>
          <div>
            <div className="flex flex-wrap items-center gap-3"><Eyebrow dark>Google Sheets</Eyebrow><span className="rounded-full border border-dashed border-cream/50 px-2.5 py-0.5 text-[12px] font-semibold text-cream">In development</span></div>
            <h2 id="sheets-title" className="display mt-5 max-w-[16ch] text-[36px] md:text-[48px]">Take your business research <Mark dark>into Google Sheets.</Mark></h2>
            <p className="mt-5 max-w-[32rem] text-[16px] leading-7 text-cream/85">Built and tested on our staging service, not yet switched on for customers. This is the flow it follows.</p>
            <ol className="mt-9 space-y-5">
              {SHEETS_STEPS.map(([t, l], i) => (
                <li key={t} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3">
                  <span aria-hidden className="flex size-8 items-center justify-center rounded-full border border-cream/40 text-[13px] font-bold">{i + 1}</span>
                  <span><span className="block text-[16px] font-semibold">{t}</span><span className="mt-0.5 block text-[14.5px] leading-6 text-cream/80">{l}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <SheetsDemo />
        </div>
      </section>

      {/* 4. How integrations work: three steps on one line */}
      <section aria-labelledby="how-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>How integrations work</Eyebrow>
          <h2 id="how-title" className={cx(H2, "mt-5 max-w-[17ch]")}>Three steps, <Mark>no new habits.</Mark></h2>
          <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
            <span aria-hidden className="absolute left-5 right-5 top-5 hidden h-px bg-black/15 md:block" />
            {([
              [Plug, "Connect your tools", "Your owner adds Slack in Settings; each member connects their own Google account when Sheets opens."],
              [ListChecks, "Select the information", "Search, select records and choose fields. Costs are quoted before anything is charged."],
              [Workflow, "Keep working where you are", "Alerts land in your channel, exports in your file or spreadsheet. Disconnect whenever you want."],
            ] as const).map(([I, t, l]) => (
              <li key={t} className="relative">
                <span aria-hidden className="relative flex size-10 items-center justify-center rounded-full bg-olive text-cream"><I size={18} /></span>
                <h3 className="mt-6 text-[19px] font-semibold text-black">{t}</h3>
                <p className="mt-2 max-w-[22rem] text-[15px] leading-7 text-cream-muted">{l}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[12ch]")}>Integrations, <Mark>answered.</Mark></h2>
            <p className="mt-5 text-[15px] text-cream-muted">Missing one? <a href={`mailto:${contactEmail}`} className="font-semibold text-olive hover:underline">{contactEmail}</a></p>
          </div>
          <FaqList items={INTEGRATION_FAQS} />
        </div>
      </section>

      <Closing title="Make UAEGTM part of your workflow." mark="your workflow." line="Search and preview for free, then send what you choose where your team works." a={["Explore UAEGTM", "/"]} b={["View AI integrations", "/integrations/mcp"]} />
    </SiteShell>
  );
}

/** Hero visual: UAEGTM's export destinations beside the workspace's integrations settings (fictional workspace). */
function HubWindow() {
  return (
    <div className="hero-rise min-w-0 overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-[0_40px_90px_-45px_rgb(48_52_45/0.55)]" aria-label="Example: UAEGTM export and integration settings" role="img">
      <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-3.5">
        <span className="flex items-center gap-2.5 text-[14px] font-bold"><span className="flex size-8 items-center justify-center rounded-lg bg-sage text-olive"><Settings2 size={15} /></span>Northstar Trading · Settings</span>
        <span className="text-[12px] font-semibold text-cream-muted">Sample workspace</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2">
        <div className="border-b border-black/[0.08] p-5 sm:border-b-0 sm:border-r">
          <p className="text-[12.5px] font-semibold text-cream-muted">Export 24 companies to</p>
          <ul className="mt-3 space-y-2">
            <li className="flex flex-wrap items-center gap-3 rounded-xl border border-olive bg-sage/40 px-3 py-2.5 text-[13.5px] font-semibold"><span className="flex size-4 items-center justify-center rounded-full border-[5px] border-olive bg-white" />CSV download<StatusPill s="built_in" className="ms-auto" /></li>
            <li className="flex flex-wrap items-center gap-3 rounded-xl border border-black/10 px-3 py-2.5 text-[13.5px] font-semibold text-black/80"><span className="size-4 rounded-full border border-black/30" />Google Sheets<StatusPill s="in_development" className="ms-auto" /></li>
          </ul>
          <p className="mt-4 rounded-xl bg-cream/70 px-3 py-2.5 text-[12.5px] text-black/80">Quote: 18 credits. 6 emails already unlocked are free.</p>
        </div>
        <div className="p-5">
          <p className="text-[12.5px] font-semibold text-cream-muted">Integrations</p>
          <ul className="mt-3 divide-y divide-black/[0.07]">
            {[["Slack", "#sales-alerts · low balance, team, purchases", "available"], ["Google Sheets", "Each member connects their own account", "in_development"], ["Claude", "MCP connection", "in_development"], ["ChatGPT", "MCP connection", "in_development"]].map(([n, l, s]) => (
              <li key={n} className="flex items-center gap-3 py-2.5">
                <NameTile name={n} />
                <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-semibold">{n}</span><span className="block truncate text-[12px] text-cream-muted">{l}</span></span>
                {s === "available" ? <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-olive"><Check size={12} strokeWidth={3} />Connected</span> : <StatusPill s={s as Status} />}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Google Sheets demo: the export's destination step and the sheet it fills (fictional companies, no contact values). */
function SheetsDemo() {
  const rows = [["Saffron Line Hospitality", "Hospitality", "Dubai", "saffronline.example"], ["Gulfmark Interiors", "Construction", "Abu Dhabi", "gulfmark.example"], ["Coral Bay Logistics", "Logistics", "Sharjah", "coralbay.example"], ["Al Noor Foods Trading", "Food & beverages", "Dubai", "alnoorfoods.example"]];
  return (
    <div className="min-w-0 space-y-4 self-center" role="img" aria-label="Example: an export sent to a Google Sheet">
      <div className="rounded-[20px] bg-white p-5 text-black shadow-[0_30px_70px_-40px_rgb(0_0_0/0.6)]">
        <p className="flex items-center justify-between gap-3 text-[14px] font-bold">Export 4 companies<span className="rounded-full bg-cream px-2.5 py-0.5 text-[12px] font-semibold">Quote: 0 credits</span></p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <span className="flex items-center gap-2 rounded-xl border border-black/10 px-3 py-2 text-[13px]"><Download size={14} className="text-olive" />CSV download</span>
          <span className="flex items-center gap-2 rounded-xl border border-olive bg-sage/40 px-3 py-2 text-[13px] font-semibold"><FileSpreadsheet size={14} className="text-olive" />Google Sheets · New sheet</span>
        </div>
      </div>
      <div className="overflow-hidden rounded-[20px] bg-white text-black shadow-[0_30px_70px_-40px_rgb(0_0_0/0.6)]">
        <div className="flex items-center gap-2 border-b border-black/10 bg-[#F7F8F6] px-4 py-2.5 text-[12.5px] font-semibold"><FileSpreadsheet size={15} className="text-olive" />UAEGTM export · Dubai and Abu Dhabi</div>
        <table className="w-full text-left text-[12.5px]">
          <thead><tr className="border-b border-black/10 bg-[#FBFBFA] text-black/70">{["", "Company", "Industry", "Emirate", "Website"].map((h, i) => <th key={i} className={cx("border-r border-black/[0.06] px-3 py-1.5 font-semibold last:border-r-0", i === 0 && "w-8 text-center", i === 4 && "hidden sm:table-cell")}>{h || ""}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r[0]} className="border-b border-black/[0.06] last:border-0"><td className="border-r border-black/[0.06] px-3 py-1.5 text-center text-black/60">{i + 2}</td>{r.map((c, j) => <td key={c} className={cx("border-r border-black/[0.06] px-3 py-1.5 last:border-r-0", j === 3 && "hidden sm:table-cell")}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="text-[12.5px] text-cream/75">Fictional records on example domains.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ MCP & AI assistants */

export function McpPage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const copy = copyFor("mcp");
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}?subject=${encodeURIComponent("UAEGTM MCP early access")}`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Integrations", url: `${SITE}/integrations` }, { name: "MCP & AI assistants", url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(MCP_FAQS)} />

      {/* 1. Hero: assistant → MCP connection → UAEGTM, three real screens on one line */}
      <section className="pb-20 pt-10 md:pb-24 md:pt-14">
        <div className={cx(WRAP, "text-center")}>
          <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Integrations", href: "/integrations" }, { label: "MCP & AI assistants" }]} /></div>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-dashed border-olive/50 px-3 py-1 text-[12.5px] font-semibold text-olive-dark">In development · tested on staging with Claude and ChatGPT</p>
          <h1 className="display mx-auto mt-5 max-w-[20ch] text-balance text-[40px] leading-[1.04] sm:text-[52px] lg:text-[60px]"><Painted text={copy.h1} mark="ready for your AI assistant." /></h1>
          <p className="mx-auto mt-5 max-w-[38rem] text-[17px] leading-8 text-cream-muted md:text-lg">{copy.tagline}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={mail} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href="#what-is-mcp" className="pill pill-light pill-lg">What is MCP?</a>
          </div>
        </div>
        <div className={cx(WRAP, "mt-14")}>
          <ConnectionStrip />
        </div>
      </section>

      {/* 2. What is MCP, plainly */}
      <section id="what-is-mcp" aria-labelledby="mcp-title" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16")}>
          <div>
            <Eyebrow>What is MCP?</Eyebrow>
            <h2 id="mcp-title" className={cx(H2, "mt-5 max-w-[16ch]")}>One standard plug <Mark>for AI tools.</Mark></h2>
            <p className="mt-6 max-w-[36rem] text-[17px] leading-8 text-black/85">Model Context Protocol (MCP) is an open, standard way for AI applications to connect with outside tools and data sources. Instead of every assistant needing its own custom link, a service publishes its tools once and any supporting assistant can use them.</p>
            <p className="mt-4 max-w-[36rem] text-[16px] leading-7 text-cream-muted">For UAEGTM, that means an assistant you authorise can run UAEGTM&apos;s searches, read profiles and lists, and ask you before anything costs credits, all inside the workspace you chose.</p>
          </div>
          <ul className="self-start divide-y divide-black/10 rounded-[22px] border border-black/10">
            {([[UserRound, "You stay in charge", "You sign in, choose a workspace and tick what the assistant may do."], [Search, "It uses UAEGTM's own tools", "The same searches and rules as the app, not a copy of the data."], [Lock, "Paid steps wait for you", "Reveals and exports show the cost first and charge only after you confirm."]] as const).map(([I, t, l]) => (
              <li key={t} className="flex gap-4 p-5">
                <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-olive"><I size={18} /></span>
                <span><span className="block text-[16px] font-semibold text-black">{t}</span><span className="mt-1 block text-[14.5px] leading-6 text-cream-muted">{l}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. The two assistants, side by side */}
      <section aria-labelledby="assistants-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>AI assistant integrations</Eyebrow>
          <h2 id="assistants-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Claude and ChatGPT, <Mark>tested on staging.</Mark></h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-[24px] border border-black/10 bg-black/10 md:grid-cols-2">
            {([
              ["Claude", "Anthropic", "Added as a custom connector in Claude. You sign in to UAEGTM, pick a workspace and the permissions; Claude can then search people, companies and local businesses, read profiles and lists, and, if you allowed it, request reveals and exports that you approve in the chat.", ["Searches, profiles and saved lists", "Credit balance and usage", "Reveal and export after your confirmation"]],
              ["ChatGPT", "OpenAI", "Added as a custom MCP server in ChatGPT, with the same UAEGTM sign-in and consent page. Tested with searches and the credit balance; ChatGPT asks only for read access by default, and you add more on the consent page.", ["Searches, profiles and saved lists", "Credit balance and usage", "More only if you tick it at consent"]],
            ] as const).map(([name, maker, text, list]) => (
              <article key={name} className="flex flex-col bg-white p-7 md:p-9">
                <div className="flex items-center gap-4">
                  <NameTile name={name} size="lg" />
                  <div><h3 className="text-[22px] font-semibold text-black">{name}</h3><p className="text-[13px] text-cream-muted">by {maker}</p></div>
                  <StatusPill s="in_development" className="ms-auto" />
                </div>
                <p className="mt-6 text-[15.5px] leading-7 text-black/85">{text}</p>
                <ul className="mt-6 space-y-2 border-t border-black/10 pt-5 text-[14.5px]">{list.map((x) => <li key={x} className="flex items-start gap-2.5"><Check size={15} strokeWidth={3} aria-hidden className="mt-0.5 shrink-0 text-olive" />{x}</li>)}</ul>
                <p className="mt-auto pt-6 text-[13px] text-cream-muted">Not switched on for customers yet. No connection button until it is.</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. What customers can do: real prompts and the UAEGTM tool that answers them */}
      <section aria-labelledby="do-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>What you can ask</Eyebrow>
              <h2 id="do-title" className={cx(H2, "mt-5 max-w-[16ch]")}>Ask in words. <Mark>UAEGTM searches.</Mark></h2>
            </div>
            <StatusPill s="in_development" />
          </div>
          <ul className="mt-12 grid gap-x-10 gap-y-10 md:grid-cols-2">
            {MCP_PROMPTS.map((p) => (
              <li key={p.title}>
                <h3 className="text-[13px] font-semibold text-olive">{p.title}</h3>
                <p className="mt-3 rounded-[20px] rounded-tl-md bg-cream px-5 py-4 text-[16.5px] leading-7 text-black">&ldquo;{p.prompt}&rdquo;</p>
                <p className="mt-3 flex items-start gap-2.5 pl-1 text-[14.5px] leading-6 text-cream-muted"><Sparkles size={15} aria-hidden className="mt-1 shrink-0 text-olive" />{p.how}</p>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-[13.5px] text-cream-muted">Assistants never receive contact values or export files: reveals unlock details inside UAEGTM, and exports are downloaded from UAEGTM.</p>
        </div>
      </section>

      {/* 5. How the connection works */}
      <section aria-labelledby="connect-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>How the connection works</Eyebrow>
          <h2 id="connect-title" className={cx(H2, "mt-5 max-w-[17ch]")}>Connect once, <Mark>on your terms.</Mark></h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {([["Connect an authorised assistant", "Add UAEGTM's server address in Claude or ChatGPT."], ["Sign in to UAEGTM", "Choose the workspace, then tick what the assistant may do: read, lists, reveal, export."], ["Ask your questions", "The assistant uses only the tools you allowed, with your role's access in that workspace."]] as const).map(([t, l], i) => (
              <li key={t} className="rounded-[22px] border border-black/10 bg-white p-6">
                <span className="text-[13px] font-semibold text-olive">Step {i + 1}</span>
                <h3 className="mt-3 text-[18px] font-semibold text-black">{t}</h3>
                <p className="mt-2 text-[14.5px] leading-6 text-cream-muted">{l}</p>
              </li>
            ))}
          </ol>
          <dl className="mt-10 grid gap-x-10 gap-y-6 border-t border-black/15 pt-8 sm:grid-cols-2 lg:grid-cols-4">
            {[["Authentication", "OAuth sign-in with your UAEGTM account. The assistant never sees your password."], ["Authorisation", "You choose the permissions on UAEGTM's consent page; reveal and export start switched off."], ["Workspace permissions", "One workspace per connection, and only what your role there can see or do."], ["Data boundaries", "No contact values and no export files leave UAEGTM through the assistant."]].map(([t, l]) => (
              <div key={t}><dt className="text-[15px] font-semibold text-black">{t}</dt><dd className="mt-1.5 text-[14px] leading-6 text-cream-muted">{l}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      {/* 6. Security and privacy */}
      <section aria-labelledby="security-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16")}>
          <div>
            <Eyebrow dark>Security and privacy</Eyebrow>
            <h2 id="security-title" className="display mt-5 max-w-[14ch] text-[36px] md:text-[48px]">Your permissions <Mark dark>travel with it.</Mark></h2>
          </div>
          <ul className="divide-y divide-cream/15 border-y border-cream/15">
            {([
              [KeyRound, "You authorise every connection", "Nothing connects until you sign in and agree on UAEGTM's own page."],
              [UserRound, "Access follows your workspace role", "A member's assistant sees what that member sees, nothing more."],
              [ShieldCheck, "Only what the integration permits", "Searches and profiles without contact values; paid steps only with your confirmation."],
              [CircleSlash, "Disconnect at any time", "In UAEGTM, by you or your workspace owner. It stops working at once."],
              [Lock, "Nothing logged that shouldn't be", "UAEGTM records which tool ran and when, never your questions' contents or contact values."],
            ] as const).map(([I, t, l]) => (
              <li key={t} className="flex gap-4 py-5">
                <I size={20} aria-hidden className="mt-0.5 shrink-0 text-sage" />
                <span><span className="block text-[16px] font-semibold">{t}</span><span className="mt-1 block text-[14.5px] leading-6 text-cream/80">{l}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 7. Technical overview */}
      <section id="technical" aria-labelledby="tech-title" className="scroll-mt-24 py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>For developers</Eyebrow>
          <h2 id="tech-title" className={cx(H2, "mt-5 max-w-[16ch]")}>The technical <Mark>overview.</Mark></h2>
          <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <dl className="divide-y divide-black/10 self-start rounded-[22px] border border-black/10 bg-white">
              {[
                ["Protocol", "Model Context Protocol, Streamable HTTP transport, JSON responses."],
                ["Supported clients", "Claude (custom connector) and ChatGPT (custom MCP server), both tested on staging. Other MCP clients with OAuth 2.1 should work."],
                ["Authentication", "OAuth 2.1 authorization code with PKCE (S256). Clients register with a Client ID Metadata Document or dynamic registration."],
                ["Tokens", "Short-lived access tokens; refresh tokens rotate on every use."],
                ["Permissions", "Four scopes chosen at consent; every call re-checks the connection, the scope, the member's role and the workspace."],
                ["Errors and access", "Calls are refused when the connection was disconnected, a scope is missing, the member left the workspace or a rate limit is reached."],
                ["Server address", "Shared with early-access customers while MCP is in development."],
              ].map(([k, v]) => (
                <div key={k} className="grid gap-1 px-5 py-4 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-4"><dt className="text-[13.5px] font-semibold text-black">{k}</dt><dd className="text-[14px] leading-6 text-black/80">{v}</dd></div>
              ))}
            </dl>
            <div>
              <h3 className="text-[17px] font-semibold text-black">Available tools, by scope</h3>
              <ul className="mt-5 space-y-5">
                {MCP_TOOLS.map((g) => (
                  <li key={g.scope} className="border-l-2 border-olive pl-4">
                    <p className="flex flex-wrap items-baseline gap-x-3"><code className="text-[13.5px] font-semibold text-olive-dark">{g.scope}</code><span className="text-[13px] text-cream-muted">{g.label}</span></p>
                    <p className="mt-1 text-[14px] text-black/80">{g.line}</p>
                    <p className="mt-2 flex flex-wrap gap-1.5">{g.tools.map((t) => <code key={t} className="rounded-md bg-white px-2 py-0.5 text-[12px] text-black ring-1 ring-black/10">{t}</code>)}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-4 rounded-[20px] bg-cream px-5 py-4">
                <p className="min-w-[14rem] flex-1 text-[14.5px] text-black">No public developer guide yet. Ask for early access and we&apos;ll share the server address and setup.</p>
                <a href={mail} className="pill pill-olive text-sm"><MessageSquare size={15} aria-hidden />Ask about early access</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[12ch]")}>MCP, <Mark>answered.</Mark></h2>
          </div>
          <FaqList items={MCP_FAQS} />
        </div>
      </section>

      <Closing title="Bring UAEGTM into the way you work." mark="the way you work." line="Explore UAE business intelligence through supported AI connections." a={["Explore integrations", "/integrations"]} b={["Create an account", signUp]} />
    </SiteShell>
  );
}

/** MCP hero: an assistant chat, UAEGTM's consent page and the search it runs (fictional workspace and records). */
function ConnectionStrip() {
  return (
    <div role="img" aria-label="Example: an AI assistant connected to UAEGTM through MCP" className="hero-rise grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,0.85fr)_auto_minmax(0,1fr)] lg:items-center">
      <div className="rounded-[22px] border border-black/10 bg-white p-5 shadow-[0_30px_70px_-45px_rgb(48_52_45/0.5)]">
        <p className="flex items-center gap-2 text-[12.5px] font-semibold text-cream-muted"><MessageSquare size={14} className="text-olive" />Your AI assistant</p>
        <p className="mt-4 ml-auto max-w-[90%] rounded-2xl rounded-tr-md bg-cream px-4 py-3 text-[14px]">Find clinics in Abu Dhabi with Instagram listed and no website listed.</p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sage px-2.5 py-1 text-[11.5px] font-semibold text-olive-dark"><Search size={11} />search_local_businesses</p>
        <p className="mt-3 max-w-[92%] text-[14px] leading-6 text-black/85">I found 3 clinics in your UAEGTM workspace. Contact details stay masked; want me to save them to a list?</p>
      </div>
      <Link2 aria-hidden className="mx-auto hidden text-olive lg:block" size={20} />
      <div className="rounded-[22px] bg-olive p-5 text-cream shadow-[0_30px_70px_-40px_rgb(0_0_0/0.55)]">
        <p className="text-[12.5px] font-semibold text-sage">MCP connection · UAEGTM sign-in</p>
        <p className="mt-3 text-[15px] font-semibold">Allow access to Northstar Trading?</p>
        <ul className="mt-3 space-y-1.5 text-[13px]">
          {[["Read searches and lists", true], ["Create lists", true], ["Reveal contacts", false], ["Prepare exports", false]].map(([t, on]) => (
            <li key={t as string} className="flex items-center gap-2"><span className={cx("flex size-4 items-center justify-center rounded-[4px] border", on ? "border-sage bg-sage text-olive" : "border-cream/40")}>{on && <Check size={10} strokeWidth={3} />}</span>{t as string}</li>
          ))}
        </ul>
        <p className="mt-4 rounded-full bg-cream px-3 py-1.5 text-center text-[12.5px] font-semibold text-olive">Allow</p>
      </div>
      <Link2 aria-hidden className="mx-auto hidden text-olive lg:block" size={20} />
      <div className="rounded-[22px] border border-black/10 bg-white p-5 shadow-[0_30px_70px_-45px_rgb(48_52_45/0.5)]">
        <p className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-cream-muted"><span>UAEGTM · Local businesses</span><Bell size={13} className="text-olive" /></p>
        <p className="mt-3 flex flex-wrap gap-1"><span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-olive-dark">Abu Dhabi</span><span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-olive-dark">Has: Instagram</span><span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-olive-dark">Missing: Website</span></p>
        <ul className="mt-3 divide-y divide-black/[0.07] text-[13px]">
          {["Pearl Grove Dental Clinic", "Mina Skin and Laser Centre", "Al Reem Physio Studio"].map((n) => <li key={n} className="flex items-center justify-between gap-2 py-2"><span className="font-semibold">{n}</span><span className="inline-flex items-center gap-1 text-[11px] text-cream-muted"><Lock size={10} />masked</span></li>)}
        </ul>
        <p className="mt-2 text-[11.5px] text-cream-muted">Fictional records</p>
      </div>
    </div>
  );
}
