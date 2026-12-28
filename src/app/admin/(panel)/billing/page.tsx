import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { BillingTabs } from "@/components/admin/billing-tabs";
import { DescriptionList, Notice, PageHeader, Panel, StatCard, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { billingCounts } from "@/lib/billing/admin-read";
import { StripeKeys } from "@/components/admin/stripe-keys";
import { stripeCredentialView, withStoredStripe } from "@/lib/billing/credentials";
import { billingSecretStatus, type BillingEnv } from "@/lib/billing/env";
import { appBase } from "@/lib/hosts";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { BILLING_LIVE_APPROVED, getBilling, PROVIDER_NAMES } from "@/lib/billing/settings";
import { getCoreDb } from "@/lib/db/core";
import { TrendBars } from "@/components/admin/charts";
import { readTrends } from "@/lib/admin/trends";

export const dynamic = "force-dynamic";

const SECRET_LABELS: Record<string, string> = { set: "Set", not_set: "Not set", refused_live_key: "Refused: live key", not_a_test_key: "Refused: not a test key" };

export default async function BillingOverview() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { env } = await getCloudflareContext({ async: true });
  const raw = env as unknown as BillingEnv & PrivacyKeyEnv;
  const core = await getCoreDb();
  const [settings, c, e, stripeView, trends] = await Promise.all([getBilling(core), billingCounts(core), withStoredStripe(raw, core), stripeCredentialView(core, raw), readTrends(core, new Date(), 30)]);
  const secrets = billingSecretStatus(e);
  const appEnv = e.APP_ENV ?? "development";
  const orders = (s: string) => c.orders[s] ?? 0;
  const tone = (v: string) => (v === "set" ? "ok" : v === "not_set" ? "neutral" : "error");
  const inferred = [
    { n: c.staleOpenOrders, label: "orders still open 10 or more minutes after they were created", href: "/admin/billing/orders?status=pending" },
    { n: c.unprocessedEvents, label: "payment events received but not processed after 15 minutes", href: "/admin/billing/events?status=received" },
    { n: c.failedEvents, label: "payment events that failed", href: "/admin/billing/events?status=failed" },
    { n: c.paymentsWithoutGrant, label: "payments whose credits don't match a credit allocation", href: "/admin/billing/payments" },
    { n: c.openReviews, label: "reviews waiting for a decision", href: "/admin/billing/reviews" },
  ];

  return (
    <>
      <PageHeader title="Billing" description="One-time credit purchases through Stripe in test mode. Read from this environment's database when the page loaded." />
      <BillingTabs active="" />
      <div className="mb-6 space-y-2">
        {appEnv === "production" && <Notice tone="warn" title="Billing is locked in production">Live payments aren&apos;t approved. Nothing can be bought here.</Notice>}
        {!BILLING_LIVE_APPROVED && appEnv !== "production" && <Notice title="Test mode only">Only Stripe test keys are accepted and every price is a test price. Subscriptions and Dodo Payments are deferred (C-61, C-64).</Notice>}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Paid orders" value={orders("paid").toLocaleString("en-US")} />
        <StatCard label="Unpaid orders" value={(orders("created") + orders("pending") + orders("needs_review")).toLocaleString("en-US")} />
        <StatCard label="Payments" value={c.payments.toLocaleString("en-US")} />
        <StatCard label="Refunds" value={c.refunds.toLocaleString("en-US")} />
        <StatCard label="Open disputes" value={c.openDisputes.toLocaleString("en-US")} />
        <StatCard label="Open reviews" value={c.openReviews.toLocaleString("en-US")} />
      </div>
      <section aria-label="Billing activity" className="ui-panel mb-6 rounded-lg border border-line bg-white px-5 py-4">
        <TrendBars title="Orders created, last 30 days" points={trends.ordersCreated} unit="orders" />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Settings" description="Read-only here. Billing switches are changed through the billing API only, with an audit entry.">
          <DescriptionList
            items={[
              { term: "Environment", value: <span className="capitalize">{appEnv}</span> },
              { term: "Billing", value: <StatusBadge tone={settings.enabled ? "ok" : "neutral"}>{settings.enabled ? "On" : "Off"}</StatusBadge> },
              { term: "Default provider", value: PROVIDER_NAMES[settings.defaultProvider] },
              { term: "Stripe", value: <StatusBadge tone={settings.providers.stripe.enabled ? "ok" : "neutral"}>{settings.providers.stripe.enabled ? "On (test mode)" : "Off"}</StatusBadge> },
              { term: "Stripe API key", value: <StatusBadge tone={tone(secrets.stripe.apiKey)}>{SECRET_LABELS[secrets.stripe.apiKey]}</StatusBadge> },
              { term: "Stripe webhook secret", value: <StatusBadge tone={tone(secrets.stripe.webhookSecret)}>{SECRET_LABELS[secrets.stripe.webhookSecret]}</StatusBadge> },
              { term: "Dodo Payments", value: <StatusBadge tone="planned">Not connected (deferred)</StatusBadge> },
            ]}
          />
        </Panel>
        <Panel title="Reconciliation (inferred)" description="Worked out from orders, events, payments and reviews now. Reconciliation runs every 15 minutes, but its run results aren't stored, so this is not a reconciliation result.">
          <ul className="divide-y divide-line text-sm">
            {inferred.map((i) => (
              <li key={i.label} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span className="font-medium tabular-nums">{i.n.toLocaleString("en-US")}</span> {i.label}
                </span>
                {i.n > 0 && <Link href={i.href} className="shrink-0 text-brand-green underline-offset-2 hover:underline">Review<span className="sr-only"> {i.label}</span></Link>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="mt-6">
        <StripeKeys view={stripeView} webhookUrl={`${raw.PUBLIC_APP_URL ?? appBase(env)}/api/billing/webhooks/stripe`} />
      </div>
    </>
  );
}
