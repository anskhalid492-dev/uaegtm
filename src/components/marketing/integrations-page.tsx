// Integrations (/integrations) and MCP & AI assistants (/integrations/mcp), rebuilt C-134: fewer words, the
// product shown instead of described. Every status comes from src/lib/marketing/integrations.ts. No third-party
// logos (names in UAEGTM's own tiles), no connect buttons, and no MCP address until the switch is on.
import { ArrowRight, Bell, Check, Download, FileSpreadsheet, Lock, Search, Sparkles, X } from "lucide-react";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import { INTEGRATION_FAQS, INTEGRATIONS, MCP_FAQS, MCP_PROMPTS, MCP_STEPS, MCP_TOOLS, SLACK_ALERTS, STATUS_LABEL, type Status } from "@/lib/marketing/integrations";
import { Breadcrumbs, breadcrumbLd, DemoTag, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const TONE: Record<Status, string> = {
  available: "bg-olive text-cream",
  built_in: "bg-sage text-olive-dark",
  at_launch: "bg-cream text-olive-dark ring-1 ring-inset ring-olive/30",
  planned: "ring-1 ring-inset ring-black/15 text-black/75",
};
function StatusPill({ s }: { s: Status }) {
  return <span className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold", TONE[s])}><span aria-hidden className={cx("size-1.5 rounded-full", s === "available" ? "bg-sage" : s === "at_launch" ? "bg-olive/60" : "bg-olive")} />{STATUS_LABEL[s]}</span>;
}
/** A name tile in UAEGTM's own style (no third-party logos). */
function Tile({ name, dark }: { name: string; dark?: boolean }) {
  return <span aria-hidden className={cx("flex size-12 shrink-0 items-center justify-center rounded-2xl text-[19px] font-bold", dark ? "bg-white/10 text-cream" : "bg-sage text-olive")}>{name === "CSV export" ? <Download size={20} /> : name === "Google Sheets" ? <FileSpreadsheet size={20} /> : name === "Slack" ? <Bell size={20} /> : name.slice(0, 1)}</span>;
}
function Hero({ k, crumbs, children, actions }: { k: "integrations" | "mcp"; crumbs: { label: string; href?: string }[]; children: React.ReactNode; actions: React.ReactNode }) {
  const c = copyFor(k);
  const words = c.h1.replace(/\.$/, "").split(" ");
  const tail = words.splice(-2).join(" ");
  return (
    <section className="overflow-hidden bg-sage-faint">
      <div className={cx(WRAP, "pb-16 pt-10 md:pb-24")}>
        <Breadcrumbs items={crumbs} />
        <div className="mt-10 text-center">
          <h1 className="display mx-auto max-w-[18ch] text-[42px] leading-[1.04] text-black md:text-[66px]">{words.join(" ")} <Mark>{tail}.</Mark></h1>
          <p className="mx-auto mt-5 max-w-[34rem] text-[18px] leading-8 text-cream-muted">{c.tagline}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>
        </div>
        <div className="mx-auto mt-14 max-w-[64rem]">{children}</div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ /integrations

export function IntegrationsPage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const signUp = `${app}/sign-up`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "UAEGTM", url: SITE }, { name: "Integrations", url: `${SITE}/integrations` }])} />
      <JsonLd data={faqLd(INTEGRATION_FAQS)} />
      <Hero k="integrations" crumbs={[{ label: "Home", href: "/" }, { label: "Integrations" }]} actions={<><a href="#directory" className="pill pill-olive pill-lg">See integrations<ArrowRight size={17} aria-hidden /></a><a href="/integrations/mcp" className="pill pill-light pill-lg">AI assistants</a></>}>
        <Hub />
      </Hero>

      {/* Directory */}
      <section id="directory" aria-labelledby="dir-title" className="scroll-mt-20 py-20 md:py-28">
        <div className={WRAP}>
          <h2 id="dir-title" className={cx(H2, "max-w-[16ch]")}>Five ways out of <Mark>UAEGTM.</Mark></h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INTEGRATIONS.map((i) => {
              const inner = (
                <>
                  <div className="flex items-start justify-between gap-3"><Tile name={i.name} /><StatusPill s={i.status} /></div>
                  <p className="mt-5 text-[19px] font-semibold text-black">{i.name}</p>
                  <p className="text-[13px] font-medium text-cream-muted">{i.kind}</p>
                  <p className="mt-3 text-[15px] leading-6 text-black/85">{i.line}</p>
                  {i.href && <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-olive">How it works<ArrowRight size={14} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>}
                </>
              );
              const box = "group flex h-full flex-col rounded-3xl border border-black/10 bg-white p-6";
              return <li key={i.key}>{i.href ? <a href={i.href} className={cx(box, "hover:border-olive/40")}>{inner}</a> : <div className={box}>{inner}</div>}</li>;
            })}
          </ul>
        </div>
      </section>

      {/* Google Sheets */}
      <section id="google-sheets" aria-labelledby="sheets-title" className="scroll-mt-20 bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
          <div>
            <StatusPill s="at_launch" />
            <h2 id="sheets-title" className={cx(H2, "mt-5 max-w-[12ch]")}>Export to a <Mark>spreadsheet.</Mark></h2>
            <p className="mt-5 max-w-[28rem] text-[17px] leading-8 text-cream-muted">Same export, same quote. Pick Google Sheets as the destination and the rows land in your Drive.</p>
            <ul className="mt-6 space-y-2.5 text-[15px] text-black/85">
              {["Only spreadsheets UAEGTM creates or you pick", "Removed records left out, batch by batch", "Falls back to CSV, free for 7 days"].map((t) => <li key={t} className="flex gap-2.5"><Check size={17} aria-hidden className="mt-0.5 shrink-0 text-olive" />{t}</li>)}
            </ul>
          </div>
          <ExportDialog />
        </div>
      </section>

      {/* Slack */}
      <section id="slack" aria-labelledby="slack-title" className="scroll-mt-20 py-20 md:py-28">
        <div className={cx(WRAP, "grid items-center gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]")}>
          <SlackFeed />
          <div>
            <StatusPill s="available" />
            <h2 id="slack-title" className={cx(H2, "mt-5 max-w-[12ch]")}>Alerts where your team <Mark>talks.</Mark></h2>
            <p className="mt-5 max-w-[28rem] text-[17px] leading-8 text-cream-muted">The owner adds a Slack webhook once. Balance, team and spending alerts follow. No contact details, ever.</p>
          </div>
        </div>
      </section>

      {/* AI assistants */}
      <section aria-labelledby="ai-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={cx(WRAP, "grid items-center gap-12 lg:grid-cols-2")}>
          <div>
            <StatusPill s="at_launch" />
            <h2 id="ai-title" className="display mt-5 max-w-[13ch] text-[36px] md:text-[52px]">Ask Claude or ChatGPT to <Mark dark>search.</Mark></h2>
            <p className="mt-5 max-w-[28rem] text-[17px] leading-8 text-cream/85">Through UAEGTM&apos;s MCP server: your account, one workspace, and every paid step confirmed by you.</p>
            <a href="/integrations/mcp" className="pill pill-sage pill-lg mt-8">How MCP works<ArrowRight size={17} aria-hidden /></a>
          </div>
          <Chat dark />
        </div>
      </section>

      <section aria-labelledby="int-faq" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
          <h2 id="int-faq" className={cx(H2, "max-w-[10ch]")}>Quick <Mark>answers</Mark></h2>
          <FaqList items={INTEGRATION_FAQS} />
        </div>
      </section>
      <HomeClosing signUp={signUp} mail={`mailto:${contactEmail}`} />
    </SiteShell>
  );
}

/** UAEGTM in the middle, each integration around it with its status. */
function Hub() {
  return (
    <div className="relative rounded-[32px] border border-black/10 bg-white p-6 shadow-[0_30px_80px_-50px_rgb(36_75_59/0.7)] md:p-10">
      <div className="grid items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
        <ul className="grid gap-3">{INTEGRATIONS.slice(0, 3).map((i) => <HubRow key={i.key} i={i} />)}</ul>
        <div className="mx-auto flex size-36 flex-col items-center justify-center rounded-full bg-olive text-center text-cream shadow-[0_0_0_12px_rgb(220_229_213/0.7)]">
          <span className="display text-[26px] leading-none">uaegtm</span>
          <span className="mt-1.5 text-[12px] text-cream/80">your workspace</span>
        </div>
        <ul className="grid gap-3">{INTEGRATIONS.slice(3).map((i) => <HubRow key={i.key} i={i} />)}</ul>
      </div>
    </div>
  );
}
function HubRow({ i }: { i: (typeof INTEGRATIONS)[number] }) {
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-2xl border border-black/10 bg-sage-faint px-3 py-2.5">
      <Tile name={i.name} />
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold text-black">{i.name}</span><span className="block truncate text-[12.5px] text-cream-muted">{i.kind}</span></span>
      <StatusPill s={i.status} />
    </li>
  );
}

/** The export dialog with Google Sheets chosen, and the sheet it fills. */
function ExportDialog() {
  const rows = [["Al Noor Trading", "Dubai", "Wholesale"], ["Palm Bay Clinics", "Abu Dhabi", "Healthcare"], ["Coral Logistics", "Sharjah", "Logistics"], ["Desert Rose Café", "Ajman", "Restaurants"]];
  return (
    <div className="relative min-w-0">
      <div className="rounded-3xl border border-black/10 bg-sage-faint p-5">
        <div className="flex items-center justify-between"><p className="text-[15px] font-semibold text-black">Export 4 companies</p><DemoTag /></div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[14px]">
          <span className="flex items-center gap-2 rounded-xl border border-black/10 bg-white px-3 py-2.5 text-cream-muted"><Download size={16} aria-hidden />CSV file</span>
          <span className="flex items-center gap-2 rounded-xl border-2 border-olive bg-white px-3 py-2 font-semibold text-black"><FileSpreadsheet size={16} aria-hidden className="text-olive" />Google Sheets</span>
        </div>
        <div className="relative mt-4 overflow-x-auto rounded-2xl border border-black/10 bg-white" tabIndex={0} role="region" aria-label="Sample spreadsheet">
          <table className="w-full min-w-[22rem] text-left text-[13.5px]">
            <thead className="bg-sage/60 text-black"><tr><th className="w-8 px-3 py-2 font-medium text-cream-muted" /><th className="px-3 py-2 font-semibold">Company</th><th className="px-3 py-2 font-semibold">Emirate</th><th className="px-3 py-2 font-semibold">Industry</th></tr></thead>
            <tbody>{rows.map((r, n) => <tr key={r[0]} className="border-t border-black/10"><td className="px-3 py-2 text-cream-muted">{n + 2}</td>{r.map((c) => <td key={c} className="px-3 py-2 text-black/90">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="mt-4 flex items-center justify-between rounded-xl bg-white px-3 py-2.5 text-[14px]"><span className="text-cream-muted">Quote before you confirm</span><span className="font-semibold text-black">Already unlocked: free</span></p>
      </div>
    </div>
  );
}

function SlackFeed() {
  return (
    <div className="min-w-0 rounded-3xl border border-black/10 bg-white p-5 shadow-[0_24px_60px_-44px_rgb(48_52_45/0.7)]">
      <div className="flex items-center justify-between border-b border-black/10 pb-3"><p className="text-[15px] font-semibold text-black"># sales-ops</p><DemoTag /></div>
      <ul className="mt-2 divide-y divide-black/5">
        {SLACK_ALERTS.map(([k, t]) => (
          <li key={k} className="flex gap-3 py-3">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-olive text-[13px] font-bold text-cream">u</span>
            <div className="min-w-0"><p className="text-[14px]"><span className="font-semibold text-black">UAEGTM</span> <span className="text-cream-muted">{k}</span></p><p className="text-[15px] text-black/90">{t}</p></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A chat where the assistant runs a UAEGTM search (fictional sample results). */
function Chat({ dark }: { dark?: boolean }) {
  const rows = [["Smile Studio Clinic", "Khalifa City"], ["Bright Care Polyclinic", "Al Reem Island"], ["Oasis Dental Centre", "Mussafah"]];
  return (
    <div className={cx("min-w-0 rounded-3xl p-5", dark ? "bg-white text-black" : "border border-black/10 bg-white shadow-[0_30px_80px_-50px_rgb(36_75_59/0.7)]")}>
      <div className="flex items-center justify-between"><p className="text-[13px] font-semibold text-cream-muted">Your AI assistant</p><DemoTag /></div>
      <p className="ml-auto mt-4 max-w-[85%] rounded-2xl rounded-br-md bg-sage px-4 py-3 text-[15px] text-black">Clinics in Abu Dhabi with Instagram and no website.</p>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-black/10 bg-sage-faint px-3 py-1 font-mono text-[12.5px] text-olive-dark"><Search size={13} aria-hidden />search_local_businesses</p>
      <div className="mt-3 rounded-2xl border border-black/10">
        {rows.map(([n, a]) => (
          <div key={n} className="flex items-center justify-between gap-3 border-t border-black/10 px-4 py-2.5 text-[14px] first:border-t-0">
            <span className="min-w-0 truncate font-medium text-black">{n}<span className="font-normal text-cream-muted"> · {a}</span></span>
            <span className="flex shrink-0 gap-1.5 text-[12px]"><span className="rounded-full bg-sage px-2 py-0.5 text-olive-dark">Instagram</span><span className="rounded-full px-2 py-0.5 text-cream-muted ring-1 ring-inset ring-black/15">No website</span></span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[14px] text-black/85"><Sparkles size={14} aria-hidden className="mr-1 inline text-olive" />Found matches. Want me to save them to a list?</p>
    </div>
  );
}

// ------------------------------------------------------------------ /integrations/mcp

export function McpPage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}?subject=${encodeURIComponent("UAEGTM MCP access")}`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "UAEGTM", url: SITE }, { name: "Integrations", url: `${SITE}/integrations` }, { name: "MCP & AI assistants", url: `${SITE}/integrations/mcp` }])} />
      <JsonLd data={faqLd(MCP_FAQS)} />
      <Hero k="mcp" crumbs={[{ label: "Home", href: "/" }, { label: "Integrations", href: "/integrations" }, { label: "MCP & AI assistants" }]} actions={<><a href={mail} className="pill pill-olive pill-lg">{copyFor("mcp").cta}<ArrowRight size={17} aria-hidden /></a><a href="#permissions" className="pill pill-light pill-lg">See permissions</a></>}>
        <div className="mx-auto max-w-[40rem]"><Chat /></div>
      </Hero>

      <section aria-labelledby="connect-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="connect-title" className={cx(H2, "max-w-[14ch]")}>Connected in four <Mark>steps.</Mark></h2>
            <StatusPill s="at_launch" />
          </div>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MCP_STEPS.map(([t, d], n) => (
              <li key={t} className="rounded-3xl border border-black/10 bg-white p-6">
                <span aria-hidden className="display flex size-10 items-center justify-center rounded-full bg-olive text-[18px] text-cream">{n + 1}</span>
                <p className="mt-5 text-[18px] font-semibold text-black">{t}</p>
                <p className="mt-1.5 text-[15px] leading-6 text-cream-muted">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-cream-muted">Works with Claude and ChatGPT, and any client that supports MCP with OAuth 2.1 and PKCE.</p>
        </div>
      </section>

      <section id="permissions" aria-labelledby="perm-title" className="scroll-mt-20 bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
          <div>
            <h2 id="perm-title" className={cx(H2, "max-w-[11ch]")}>You decide what it <Mark>can do.</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[17px] leading-8 text-cream-muted">Tick permissions when you connect. Anything that costs credits shows the price in the chat and waits for your yes.</p>
            <div className="mt-8 max-w-[24rem] rounded-3xl border border-black/10 bg-sage-faint p-5">
              <div className="flex items-center justify-between"><p className="text-[14px] font-semibold text-black">Reveal 12 work emails</p><DemoTag /></div>
              <p className="display mt-3 text-[34px] leading-none text-black">12 credits</p>
              <p className="mt-1 text-[13px] text-cream-muted">Quote from UAEGTM. Nothing charged yet.</p>
              <div className="mt-4 grid grid-cols-2 gap-2 text-[14px] font-semibold"><span className="rounded-full bg-olive py-2 text-center text-cream">Confirm</span><span className="rounded-full py-2 text-center text-black ring-1 ring-inset ring-black/15">Cancel</span></div>
            </div>
          </div>
          <ul className="space-y-3">
            {MCP_TOOLS.map((t) => (
              <li key={t.scope} className="rounded-3xl border border-black/10 bg-white p-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0"><p className="text-[17px] font-semibold text-black">{t.label}</p><p className="mt-0.5 text-[14.5px] leading-6 text-cream-muted">{t.line}</p></div>
                  <Toggle state={t.on} />
                </div>
                <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${t.label} tools`}>{t.tools.map((x) => <li key={x} className="rounded-md bg-sage-faint px-2 py-0.5 font-mono text-[12px] text-olive-dark">{x}</li>)}</ul>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="prompt-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <h2 id="prompt-title" className={cx(H2, "max-w-[14ch]")}>Things to <Mark>ask.</Mark></h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MCP_PROMPTS.map((p) => (
              <li key={p.title} className="flex flex-col rounded-3xl bg-olive p-6 text-cream">
                <p className="text-[13px] font-semibold text-cream/80">{p.title}</p>
                <p className="display mt-3 text-[21px] leading-snug">&ldquo;{p.prompt}&rdquo;</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="mcp-faq" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
          <h2 id="mcp-faq" className={cx(H2, "max-w-[10ch]")}>Quick <Mark>answers</Mark></h2>
          <FaqList items={MCP_FAQS} />
        </div>
      </section>
      <HomeClosing signUp={signUp} mail={mail} />
    </SiteShell>
  );
}

function Toggle({ state }: { state: "locked" | "on" | "off" }) {
  const label = state === "locked" ? "Always on" : state === "on" ? "On by default" : "Off by default";
  return (
    <span className="flex shrink-0 items-center gap-2 text-[12.5px] font-medium text-cream-muted">
      <span className="hidden sm:inline">{label}</span>
      <span role="img" aria-label={label} className={cx("relative flex h-6 w-11 items-center rounded-full px-0.5", state === "off" ? "bg-black/15" : "bg-olive")}>
        <span className={cx("flex size-5 items-center justify-center rounded-full bg-white", state === "off" ? "" : "translate-x-5")}>{state === "locked" ? <Lock size={11} aria-hidden className="text-olive" /> : state === "on" ? <Check size={11} aria-hidden className="text-olive" /> : <X size={11} aria-hidden className="text-black/50" />}</span>
      </span>
    </span>
  );
}
