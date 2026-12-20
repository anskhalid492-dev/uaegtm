import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SupportHeader } from "@/components/support/header";
import { SupportStatus } from "@/components/support/support";
import { Icon, Notice } from "@/components/ui";
import { getPreferences } from "@/lib/account/preferences";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { categoryLabel, CUSTOMER_STATUS_LABEL } from "@/lib/support/model";
import { listCustomerTickets } from "@/lib/support/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Support · UAEGTM" };

const newButton = (
  <Link href="/app/support/new" className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-brand-green px-4 font-semibold text-white hover:bg-brand-green-hover">
    <Icon icon={Plus} className="h-4 w-4" />
    New request
  </Link>
);

// Support requests of this workspace that this person may see: their own; owners and admins see all.
export default async function SupportPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const r = await listCustomerTickets(core, actor, context.workspace.id);
  return (
    <div className="mx-auto max-w-[1100px] space-y-4">
      <SupportHeader title="Support" description="Ask the UAEGTM team for help. We reply here and email you a link when there's an answer." action={newButton} />
      {!r.ok ? (
        <Notice tone="error">{r.error}</Notice>
      ) : r.tickets.length === 0 ? (
        <section className="flex flex-col items-center rounded-[14px] border border-line bg-[#fcfdfc] px-5 pb-14 pt-12 text-center">
          <h2 className="text-[20px] font-semibold tracking-tight">No support requests yet</h2>
          <p className="mt-1.5 max-w-md text-muted">
            Questions about data, credits, exports or your account? Open a request. The <Link href="/app/help" className="font-medium text-brand-green hover:underline">documentation</Link> may already have the answer.
          </p>
          <div className="mt-6">{newButton}</div>
        </section>
      ) : (
        <section aria-labelledby="support-count" className="overflow-hidden rounded-[14px] border border-line bg-white">
          <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line px-4 py-3">
            <h2 id="support-count" className="text-[15px]">
              <strong className="font-semibold tabular-nums">{r.tickets.length}</strong> {r.tickets.length === 1 ? "request" : "requests"}
            </h2>
            <p className="text-[12.5px] text-muted">{r.seeAll ? "Every request in this workspace" : "Your own requests in this workspace"}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <caption className="sr-only">Support requests</caption>
              <thead className="bg-[#f7faf8] text-left text-[12.5px] font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Request</th>
                  <th scope="col" className="px-4 py-2.5">Topic</th>
                  <th scope="col" className="px-4 py-2.5">Status</th>
                  {r.seeAll && <th scope="col" className="px-4 py-2.5">Opened by</th>}
                  <th scope="col" className="px-4 py-2.5">Last update</th>
                </tr>
              </thead>
              <tbody>
                {r.tickets.map((t) => (
                  <tr key={t.id} className="border-t border-line hover:bg-[#f7faf8]">
                    <td className="max-w-[420px] px-4 py-3">
                      <Link href={`/app/support/${t.id}`} className="block truncate font-medium text-ink hover:text-brand-green hover:underline">
                        {t.subject}
                      </Link>
                      <span className="text-[12.5px] text-muted">#{t.number}</span>
                    </td>
                    <td className="px-4 py-3 text-muted">{categoryLabel(t.category)}</td>
                    <td className="px-4 py-3">
                      <SupportStatus status={t.status} labels={CUSTOMER_STATUS_LABEL} />
                    </td>
                    {r.seeAll && <td className="px-4 py-3 text-muted">{t.requester_id === actor.userId ? "You" : (t.requester_name ?? "A member")}</td>}
                    <td className="whitespace-nowrap px-4 py-3 text-muted">{formatTimeFor(t.updated_at, timePrefs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
