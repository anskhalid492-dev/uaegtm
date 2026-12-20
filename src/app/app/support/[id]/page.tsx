import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerReply, SupportStatus, Thread } from "@/components/support/support";
import { getPreferences } from "@/lib/account/preferences";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { categoryLabel, CUSTOMER_STATUS_LABEL } from "@/lib/support/model";
import { getCustomerTicket } from "@/lib/support/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Support request · UAEGTM" };

export default async function SupportTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { core, actor } = await requireActiveWorkspacePage();
  const r = await getCustomerTicket(core, actor, (await params).id);
  if (!r.ok) notFound();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const t = r.ticket;
  return (
    <div className="mx-auto max-w-[860px] space-y-4">
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
        <Link href="/app/support" className="hover:underline">Support</Link> <span aria-hidden>›</span> #{t.number}
      </nav>
      <header className="rounded-[14px] border border-line bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 break-words text-[22px] font-semibold tracking-tight sm:text-[26px]">{t.subject}</h1>
          <SupportStatus status={t.status} labels={CUSTOMER_STATUS_LABEL} />
        </div>
        <p className="mt-1 text-[13px] text-muted">
          #{t.number} · {categoryLabel(t.category)} · Opened {formatTimeFor(t.created_at, timePrefs)}
          {t.requester_id !== actor.userId && t.requester_name ? ` by ${t.requester_name}` : ""}
        </p>
        {t.status === "waiting_on_customer" && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13.5px] text-amber-900">UAEGTM replied and is waiting for your answer.</p>}
      </header>
      <Thread
        attachmentBase="/api/app/support/attachments"
        messages={r.messages.map((m) => ({
          id: m.id,
          author: m.author_type === "admin" ? "UAEGTM Support" : m.author_id === actor.userId ? "You" : (m.author_name ?? "A member"),
          fromUs: m.author_type === "admin",
          internal: false,
          body: m.body,
          iso: m.created_at,
          when: formatTimeFor(m.created_at, timePrefs),
          attachments: m.attachments,
        }))}
      />
      <CustomerReply ticketId={t.id} status={t.status} />
    </div>
  );
}
