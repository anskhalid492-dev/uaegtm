import { getCloudflareContext } from "@opennextjs/cloudflare";
import { BadgeCheck, Gift, Infinity as InfinityIcon, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeaderBand } from "@/components/app/skyline-art";
import { Icon, Notice } from "@/components/ui";
import { listPacks } from "@/lib/billing/packs";
import { billingGate, getBilling } from "@/lib/billing/settings";
import { currentPrice } from "@/lib/credits/prices";
import { getTrialSettings } from "@/lib/credits/settings";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { TopUps } from "./top-ups";
import { PackChoice } from "./pack-choice";
import { expiryWords, getPolicies } from "@/lib/credits/settings";
import { perThousandText } from "@/lib/billing/quote";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pricing · UAEGTM" };

const aed = (minor: number) => `AED ${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** The trial lot of this workspace, if any (C-43 trials, 7 days, credits in the ledger). */
async function trialState(core: Parameters<typeof getTrialSettings>[0], ws: string) {
  return core
    .prepare("SELECT granted, remaining, status, expires_at FROM credit_lots WHERE workspace_id = ? AND source = 'trial' ORDER BY created_at DESC LIMIT 1")
    .bind(ws)
    .first<{ granted: number; remaining: number; status: string; expires_at: string | null }>();
}
function daysLeft(iso: string | null) {
  if (!iso) return null;
  return Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));
}

// Pay-as-you-go pricing (C-86): one-time credit packs, no subscriptions or renewals. Purchases use the
// existing hosted checkout (owner only, gated, test mode); credits are added only after the payment
// provider confirms the payment, never from this page.
export default async function PricingPage({ searchParams }: { searchParams: Promise<{ pack?: string; addon?: string }> }) {
  const picked = await searchParams;
  const { core, context } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const { env } = await getCloudflareContext({ async: true });
  const [packs, settings, trial, lot, email, phone, policies] = await Promise.all([listPacks(core, { activeOnly: true }), getBilling(core), getTrialSettings(core), trialState(core, ws), currentPrice(core, "b2b.email_reveal"), currentPrice(core, "b2b.phone_reveal"), getPolicies(core)]);
  const expiry = policies.sources.purchase.expiry;
  const gate = billingGate(settings, (env as unknown as { APP_ENV?: string }).APP_ENV, settings.defaultProvider);
  const canBuy = can(context.role, "billing.manage") && gate.ok && !context.workspace.restricted_at; // the server refuses too (core/0032)
  const main = packs.filter((p) => p.catalog === "main" && p.price);
  const topups = packs.filter((p) => p.catalog === "topup" && p.price);
  const left = lot?.status === "active" ? daysLeft(lot.expires_at) : null;
  return (
    <div className="relative isolate mx-auto max-w-[1180px] space-y-8">
      <header className="relative -mx-4 px-4 pt-1 pb-8 sm:-mx-5 sm:px-5 lg:-mx-10 lg:-mt-14 lg:px-10 lg:pt-[4.5rem]">
        <HeaderBand className="bottom-0" />
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-[36px]">Simple, pay-as-you-go pricing</h1>
        <p className="mt-2 max-w-xl text-[15px] text-[#3c4340]">Pay once. Use your credits whenever you need them. No monthly subscription.</p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#3c4340]">
          {email?.price.enabled ? <span>Email reveal: {email.price.credits} {email.price.credits === 1 ? "credit" : "credits"}</span> : null}
          {phone?.price.enabled ? <span>Phone reveal: {phone.price.credits} {phone.price.credits === 1 ? "credit" : "credits"}</span> : null}
          <span>Searching and filtering: free</span>
        </p>
      </header>

      {settings && !gate.ok && <Notice tone="info">{gate.message}</Notice>}
      {gate.ok && <Notice tone="info">Payments are in test mode: test prices only, and no real card is charged.</Notice>}
      {!can(context.role, "billing.manage") && <Notice tone="info">Only the workspace owner can buy credits. Your purchases go to this workspace.</Notice>}

      <section aria-labelledby="packs-h">
        <h2 id="packs-h" className="sr-only">
          Credit packages
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {main.map((p) => (
            <li key={p.id} className={`relative flex flex-col rounded-2xl border bg-white p-6 ${p.bestValue ? "border-forest shadow-[0_18px_40px_-26px_rgb(11_107_58/0.8)]" : "border-line"}`}>
              {p.bestValue && (
                <span className="absolute -top-3 start-6 inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1 text-[12px] font-semibold text-white">
                  <Icon icon={Sparkles} className="h-3.5 w-3.5" />
                  Best value
                </span>
              )}
              <h3 className="text-lg font-bold">{p.name}</h3>
              <p className="mt-3 text-[34px] font-bold leading-none tracking-[-0.02em] tabular-nums">{aed(p.price!.amountMinor)}</p>
              <p className="mt-1 text-sm text-muted">One-time purchase</p>
              <p className="mt-4 text-[17px] font-semibold tabular-nums">{p.credits.toLocaleString("en-US")} credits</p>
              <p className="text-sm text-[#3c4340]">{perThousandText(p.price!.amountMinor, p.credits)} per 1,000 credits</p>
              <ul className="mt-4 space-y-1.5 text-sm text-[#3c4340]">
                <li className="flex items-center gap-2">
                  <Icon icon={InfinityIcon} className="h-4 w-4 text-forest" />
                  {expiry.mode === "never" ? <>Credits don&rsquo;t renew; use them whenever you need</> : <>No renewal; credits {expiryWords(expiry)}</>}
                </li>
                <li className="flex items-center gap-2">
                  <Icon icon={BadgeCheck} className="h-4 w-4 text-forest" />
                  Searching and filtering stay free
                </li>
              </ul>
              <div className="mt-auto">
                <PackChoice workspaceId={ws} canBuy={canBuy} initialAddon={picked.pack === p.id ? picked.addon : null} pack={{ id: p.id, name: p.name, credits: p.credits, amountMinor: p.price!.amountMinor }} addons={topups.map((a) => ({ id: a.id, name: a.name, credits: a.credits, amountMinor: a.price!.amountMinor }))} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      {topups.length > 0 && (
        <section aria-labelledby="topup-h" className="rounded-2xl border border-line bg-white p-6">
          <h2 id="topup-h" className="text-lg font-bold">
            Additional credits
          </h2>
          <p className="mt-1 text-sm text-muted">Top up any time with a one-time payment.</p>
          <TopUps workspaceId={ws} canBuy={canBuy} packs={topups.map((p) => ({ id: p.id, name: p.name, credits: p.credits, amountMinor: p.price!.amountMinor }))} />
        </section>
      )}

      <section aria-labelledby="trial-h" className="flex flex-wrap items-center gap-5 rounded-2xl border border-mint-line bg-[linear-gradient(100deg,#ffffff_30%,#eef8f2)] p-6">
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest text-white">
          <Icon icon={Gift} className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="trial-h" className="text-lg font-bold">
            {trial.expiryDays}-day free trial
          </h2>
          {lot && lot.status === "active" ? (
            <p className="mt-1 text-sm">
              Your trial: <strong className="tabular-nums">{lot.remaining.toLocaleString("en-US")}</strong> of {lot.granted.toLocaleString("en-US")} credits left
              {left !== null ? `, ${left === 0 ? "ending today" : `${left} ${left === 1 ? "day" : "days"} left`}` : ""}.
            </p>
          ) : lot ? (
            <p className="mt-1 text-sm">Your trial has ended. Your account stays open; buy credits whenever you need them.</p>
          ) : trial.enabled ? (
            <p className="mt-1 text-sm">Eligible new accounts get {trial.credits} credits once, for {trial.expiryDays} days. No payment method needed, no subscription and no automatic renewal.</p>
          ) : (
            <p className="mt-1 text-sm">Free trials aren&rsquo;t available right now.</p>
          )}
          <p className="mt-1 text-xs text-muted">Unused trial credits expire at the end of the trial; the countdown is always shown on Credits &amp; usage.</p>
        </div>
        <Link href="/app/credits" className="text-sm font-semibold text-brand-green hover:underline">
          See your credits
        </Link>
      </section>
    </div>
  );
}
