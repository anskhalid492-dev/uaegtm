import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { GscDisconnect, GscProperty } from "@/components/admin/seo/managers";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { buttonClass, cx, Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import * as gsc from "@/lib/seo/gsc";

// Admin → SEO → Search Console: Google's own figures (clicks, impressions, CTR, average position) for the
// connected property, read live from the Search Console API. Labelled as Google's data; nothing is estimated,
// and nothing appears until an admin connects a property.
export const dynamic = "force-dynamic";
const RANGES = [["7", "Last 7 days"], ["28", "Last 28 days"], ["90", "Last 3 months"]] as const;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const n = (v: number) => Math.round(v).toLocaleString("en-US");

function Trend({ rows }: { rows: gsc.Row[] }) {
  if (rows.length < 2) return <p className="text-sm text-muted">Not enough days of data for a chart yet.</p>;
  const W = 720, H = 160, max = (k: "clicks" | "impressions") => Math.max(1, ...rows.map((r) => r[k]));
  const line = (k: "clicks" | "impressions") => rows.map((r, i) => `${i ? "L" : "M"}${((i / (rows.length - 1)) * W).toFixed(1)},${(H - (r[k] / max(k)) * (H - 10)).toFixed(1)}`).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" role="img" aria-label={`Daily clicks and impressions from ${rows[0].keys[0]} to ${rows[rows.length - 1].keys[0]}`}>
        <path d={line("impressions")} fill="none" stroke="#B9CBBD" strokeWidth="2" />
        <path d={line("clicks")} fill="none" stroke="#244B3B" strokeWidth="2.5" />
      </svg>
      <figcaption className="mt-1 flex gap-4 text-xs text-muted"><span><span aria-hidden className="mr-1 inline-block h-0.5 w-4 bg-[#244B3B] align-middle" />Clicks (peak {n(max("clicks"))})</span><span><span aria-hidden className="mr-1 inline-block h-0.5 w-4 bg-[#B9CBBD] align-middle" />Impressions (peak {n(max("impressions"))}), each line on its own scale</span></figcaption>
    </figure>
  );
}
function Table({ title, rows, label }: { title: string; rows: gsc.Row[]; label: string }) {
  return (
    <section aria-label={title} className="rounded border border-line bg-white">
      <h2 className="border-b border-line px-4 py-2 text-sm font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="px-4 py-4 text-sm text-muted">No rows for this period.</p> : (
        <div className="relative max-h-[28rem] overflow-auto" tabIndex={0} role="region" aria-label={`${title} table`}>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">{label}</th><th className="px-3 py-2 text-right">Clicks</th><th className="px-3 py-2 text-right">Impressions</th><th className="px-3 py-2 text-right">CTR</th><th className="px-3 py-2 text-right">Avg. position</th></tr></thead>
            <tbody>{rows.slice(0, 50).map((r) => <tr key={r.keys.join("|")} className="border-t border-line"><td className="max-w-[22rem] truncate px-3 py-1.5" title={r.keys.join(" · ")}>{r.keys.join(" · ").replace(/^https?:\/\/(www\.)?uaegtm\.com/, "") || "/"}</td><td className="px-3 py-1.5 text-right tabular-nums">{n(r.clicks)}</td><td className="px-3 py-1.5 text-right tabular-nums">{n(r.impressions)}</td><td className="px-3 py-1.5 text-right tabular-nums">{pct(r.ctr)}</td><td className="px-3 py-1.5 text-right tabular-nums">{r.position.toFixed(1)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function SeoSearch({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as gsc.GscEnv;
  const s = await gsc.status(core, e);
  const days = RANGES.some(([k]) => k === sp.days) ? Number(sp.days) : 28;
  // Search Console data settles after about two days: the range ends three days ago.
  const { start, end, prevStart, prevEnd } = gsc.rangeFor(days);
  const f: gsc.GscFetch = (u, i) => fetch(u, i);
  const q = (dimensions: gsc.Query["dimensions"], a = start, b = end) => gsc.searchAnalytics(core, e, f, { start: ymd(a), end: ymd(b), dimensions, rowLimit: 1000 });
  const ready = s.connected && !!s.property;
  const [byDate, byQuery, byPage, byCountry, byDevice, byPagePrev, byAppearance] = ready ? await Promise.all([q(["date"]), q(["query"]), q(["page"]), q(["country"]), q(["device"]), q(["page"], prevStart, prevEnd), q(["searchAppearance"])]) : [];
  const rows = (r: Awaited<ReturnType<typeof q>> | undefined) => (r && r.ok ? r.rows : []);
  const failed = [byDate, byQuery].find((r) => r && !r.ok) as { ok: false; error: string } | undefined;
  const totals = rows(byDate).reduce((t, r) => ({ clicks: t.clicks + r.clicks, impressions: t.impressions + r.impressions, pos: t.pos + r.position * r.impressions }), { clicks: 0, impressions: 0, pos: 0 });
  const opp = ready ? gsc.opportunities(rows(byPage), rows(byQuery), rows(byPagePrev)) : null;
  return (
    <>
      <PageHeader title="Search Console" description="Google's own search figures for uaegtm.com, read live. Nothing here is estimated." actions={ready ? <GscDisconnect /> : undefined} />
      <SeoTabs current="search" />
      {sp.gsc === "connected" && <Notice tone="success" className="mb-4">Search Console connected.</Notice>}
      {sp.gsc === "error" && <Notice tone="error" className="mb-4">{sp.message ?? "The connection didn't finish."}</Notice>}
      {sp.gsc === "not_configured" && <Notice tone="error" className="mb-4">Google sign-in isn&apos;t configured for this environment.</Notice>}
      {!s.credentials ? (
        <Notice tone="info" title="Needs Google credentials">This environment has no Google OAuth client (the Worker secrets GOOGLE_SHEETS_CLIENT_ID and GOOGLE_SHEETS_CLIENT_SECRET). Once they&apos;re set, you can connect Search Console here.</Notice>
      ) : !s.connected ? (
        <section className="max-w-2xl space-y-3 rounded border border-line bg-white p-5 text-sm">
          <h2 className="text-base font-semibold">Connect Google Search Console</h2>
          <p>UAEGTM asks Google for read-only access to Search Console. The access is stored encrypted on the server and never reaches the browser.</p>
          <p className="text-muted">Before the first connection, in Google Cloud for this OAuth client: enable the Search Console API, add the scope webmasters.readonly to the consent screen, and add this redirect address: <code className="break-all rounded bg-surface px-1">{`<this admin address>${gsc.CALLBACK}`}</code></p>
          <a href="/api/admin/seo/gsc/connect" className={buttonClass()}>Connect Search Console</a>
        </section>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <p className="text-sm text-muted">Connected as {s.email ?? "a Google account"} {s.connectedAt && `since ${formatUaeTime(s.connectedAt)}`}. Data: Google Search Console, {ymd(start)} to {ymd(end)}.</p>
            {s.properties.length > 1 || !s.property ? <GscProperty properties={s.properties} current={s.property} /> : <p className="text-sm">Property: <span className="font-medium">{s.property}</span></p>}
          </div>
          {s.problem === "reconnect" && <Notice tone="error" className="mb-4">Google no longer accepts the stored access. Disconnect and connect again.</Notice>}
          {!s.property && <Notice tone="warn" className="mb-4">This Google account can&apos;t see a verified uaegtm.com property. Choose one above, or verify the site in Search Console first.</Notice>}
          {ready && (
            <>
              <nav aria-label="Date range" className="mb-4 flex gap-1">{RANGES.map(([k, l]) => <Link key={k} href={`/admin/seo/search?days=${k}`} aria-current={String(days) === k ? "page" : undefined} className={cx("rounded-full px-3 py-1 text-sm", String(days) === k ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>{l}</Link>)}</nav>
              {failed ? <Notice tone="error">{failed.error}</Notice> : (
                <div className="space-y-5">
                  <section aria-label="Totals" className="grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-4">
                    {[["Clicks", n(totals.clicks)], ["Impressions", n(totals.impressions)], ["Average CTR", totals.impressions ? pct(totals.clicks / totals.impressions) : "—"], ["Average position", totals.impressions ? (totals.pos / totals.impressions).toFixed(1) : "—"]].map(([l, v]) => <div key={l} className="bg-white px-4 py-3"><p className="text-xs text-muted">{l}</p><p className="text-2xl font-semibold tabular-nums">{v}</p></div>)}
                  </section>
                  <section className="rounded border border-line bg-white p-4"><h2 className="mb-2 text-sm font-semibold">Search performance</h2><Trend rows={rows(byDate)} /></section>
                  <div className="grid gap-5 xl:grid-cols-2">
                    <Table title="Search queries" rows={rows(byQuery)} label="Query" />
                    <Table title="Landing pages" rows={rows(byPage)} label="Page" />
                    <Table title="Countries" rows={rows(byCountry)} label="Country" />
                    <Table title="Devices" rows={rows(byDevice)} label="Device" />
                    {rows(byAppearance).length > 0 && <Table title="Search appearance" rows={rows(byAppearance)} label="Appearance" />}
                  </div>
                  {opp && (
                    <section aria-labelledby="opp" className="rounded border border-line bg-white p-4">
                      <h2 id="opp" className="text-sm font-semibold">Worth a look</h2>
                      <p className="mb-3 text-xs text-muted">From Google&apos;s figures above. Prompts for review, not instructions to change anything.</p>
                      <div className="grid gap-4 text-sm lg:grid-cols-3">
                        <div><h3 className="font-medium">Seen often, rarely clicked</h3><p className="text-xs text-muted">200+ impressions, under 1% CTR: the title or description may not match the search.</p><ul className="mt-2 space-y-1 text-xs">{opp.lowCtr.map((r) => <li key={r.keys[0]}>{r.keys[0].replace(/^https?:\/\/(www\.)?uaegtm\.com/, "")} ({n(r.impressions)} impressions, {pct(r.ctr)})</li>)}{!opp.lowCtr.length && <li className="text-muted">None.</li>}</ul></div>
                        <div><h3 className="font-medium">Queries just off page one</h3><p className="text-xs text-muted">Average position 8 to 20 with 50+ impressions. Some may deserve their own page.</p><ul className="mt-2 space-y-1 text-xs">{opp.near.map((r) => <li key={r.keys[0]}>&ldquo;{r.keys[0]}&rdquo; (position {r.position.toFixed(1)})</li>)}{!opp.near.length && <li className="text-muted">None.</li>}</ul></div>
                        <div><h3 className="font-medium">Pages that lost clicks</h3><p className="text-xs text-muted">At least 40% fewer clicks than the previous {days} days.</p><ul className="mt-2 space-y-1 text-xs">{opp.dropped.map((r) => <li key={r.page}>{r.page.replace(/^https?:\/\/(www\.)?uaegtm\.com/, "")} ({r.before} → {r.clicks})</li>)}{!opp.dropped.length && <li className="text-muted">None.</li>}</ul></div>
                      </div>
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
      <section className="mt-8 max-w-2xl rounded border border-line bg-surface p-4 text-sm">
        <h2 className="font-semibold">Google Analytics 4</h2>
        <p className="mt-1 text-muted">Not installed. GA4 needs a tracking script on the website and a decision on cookie consent, so it&apos;s waiting for your approval. Until then there are no sessions, users, engagement or conversion figures here.</p>
      </section>
    </>
  );
}
