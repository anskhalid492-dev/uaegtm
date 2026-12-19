import { Package, Receipt } from "lucide-react";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState, Notice, StatusBadge } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences } from "@/lib/account/preferences";
import { billingGate, getBilling } from "@/lib/billing/settings";
import { formatMoney } from "@/lib/format";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { BuyPack } from "./buy";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Billing · UAEGTM" };

const STATUS: Record<string, { label: string; tone: "ok" | "neutral" | "warn" | "error" | "info" }> = {
  created: { label: "Started", tone: "neutral" },
  pending: { label: "Awaiting payment", tone: "info" },
  paid: { label: "Paid", tone: "ok" },
  failed: { label: "Failed", tone: "error" },
  expired: { label: "Expired", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  needs_review: { label: "Being checked", tone: "warn" },
};

// Billing (C-81): credit packs through the existing checkout (startCheckout: owner only, gated, test
// mode only, credits granted only after the payment is verified) and the workspace's purchase history.
// No subscriptions; nothing here changes how payments are processed.
export default async function BillingPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  if (!can(context.role, "credits.view")) notFound();
  const ws = context.workspace.id;
  const { env } = await getCloudflareContext({ async: true });
  const settings = await getBilling(core);
  const gate = billingGate(settings, (env as unknown as { APP_ENV?: string }).APP_ENV, settings.defaultProvider);
  const [packs, orders, prefs] = await Promise.all([
    core
      .prepare(
        `SELECT k.id, k.name, k.credits, pr.amount_minor, pr.currency FROM billing_packs k
         JOIN billing_prices pr ON pr.id = (SELECT id FROM billing_prices WHERE pack_id = k.id AND provider = ? AND active = 1 AND is_test = 1 ORDER BY version DESC LIMIT 1)
         WHERE k.active = 1 ORDER BY k.sort, k.credits`,
      )
      .bind(settings.defaultProvider)
      .all<{ id: string; name: string; credits: number; amount_minor: number; currency: string }>(),
    core
      .prepare("SELECT o.id, o.created_at, o.paid_at, o.credits, o.amount_minor, o.currency, o.status, k.name AS pack FROM billing_orders o JOIN billing_packs k ON k.id = o.pack_id WHERE o.workspace_id = ? ORDER BY o.created_at DESC LIMIT 25")
      .bind(ws)
      .all<{ id: string; created_at: string; paid_at: string | null; credits: number; amount_minor: number; currency: string; status: string; pack: string }>(),
    getPreferences(core, actor.userId),
  ]);
  const canBuy = can(context.role, "billing.manage");
  return (
    <div className="space-y-5">
      <PageHeader title="Billing" description="Buy credit packs for this workspace and see past purchases. Credits are added once the payment is confirmed." />
      <Notice tone="info">Payments are in test mode: test prices only, and no real card is charged.</Notice>
      <Panel icon={Package} title="Credit packs" description={canBuy ? "One-time purchases, no subscription." : "Only the workspace owner can buy credits."}>
        {!gate.ok ? (
          <p className="text-sm text-muted">{gate.message}</p>
        ) : packs.results.length === 0 ? (
          <p className="text-sm text-muted">No credit packs are on sale right now.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-3">
            {packs.results.map((p) => (
              <li key={p.id} className="flex flex-col rounded-xl border border-line p-4">
                <p className="font-semibold">{p.name}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{p.credits.toLocaleString("en-US")} <span className="text-sm font-normal text-muted">credits</span></p>
                <p className="mt-1 text-sm text-muted">{formatMoney(p.amount_minor, p.currency)} (test price)</p>
                <div className="mt-auto pt-3">{canBuy && <BuyPack workspaceId={ws} packId={p.id} name={p.name} />}</div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel icon={Receipt} title="Purchase history">
        {orders.results.length === 0 ? (
          <EmptyState title="No purchases yet" body="Purchases of credit packs for this workspace appear here." />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Purchase history</caption>
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Pack</th>
                  <th className="py-2 pr-3 text-right font-medium">Credits</th>
                  <th className="py-2 pr-3 text-right font-medium">Amount</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.results.map((o) => (
                  <tr key={o.id} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-3 whitespace-nowrap">{formatTimeFor(o.paid_at ?? o.created_at, prefs.time)}</td>
                    <td className="py-2.5 pr-3">{o.pack}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{o.credits.toLocaleString("en-US")}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{formatMoney(o.amount_minor, o.currency)}</td>
                    <td className="py-2.5">
                      <StatusBadge tone={STATUS[o.status]?.tone ?? "neutral"}>{STATUS[o.status]?.label ?? o.status}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-muted">Receipts come from the payment provider by email. For a refund or an invoice question, contact support.</p>
      </Panel>
    </div>
  );
}
