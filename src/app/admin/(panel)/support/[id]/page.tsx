import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminControls, AdminReply, SupportStatus, Thread } from "@/components/support/support";
import { DescriptionList, PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { ADMIN_STATUS_LABEL, categoryLabel } from "@/lib/support/model";
import { adminGetTicket } from "@/lib/support/service";

export const dynamic = "force-dynamic";

export default async function AdminSupportTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const r = await adminGetTicket(await getCoreDb(), (await params).id);
  if (!r) notFound();
  const t = r.ticket;
  const me = access.admin.email;
  return (
    <>
      <PageHeader title={`#${t.number} ${t.subject}`} description="Replies are shown to the customer and emailed as a link. Internal notes are never shown to the customer." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <Thread
            attachmentBase="/api/admin/support/attachments"
            messages={r.messages.map((m) => ({
              id: m.id,
              author: m.author_type === "admin" ? `${m.author_id} (UAEGTM)` : (m.author_name ?? "Customer"),
              fromUs: m.author_type === "admin",
              internal: m.internal === 1,
              body: m.body,
              iso: m.created_at,
              when: `${formatUaeTime(m.created_at)} UAE`,
              attachments: m.attachments,
            }))}
          />
          <AdminReply ticketId={t.id} />
        </div>
        <aside className="space-y-4">
          <Panel title="Request">
            <div className="p-4">
              <div className="mb-3"><SupportStatus status={t.status} labels={ADMIN_STATUS_LABEL} /></div>
              <DescriptionList
                items={[
                  { term: "Workspace", value: <Link href={`/admin/workspaces/${t.workspace_id}`} className="text-brand-green hover:underline">{t.workspace_name}</Link> },
                  { term: "Requester", value: t.requester_email ?? "Deleted account" },
                  { term: "Topic", value: categoryLabel(t.category) },
                  { term: "Opened", value: `${formatUaeTime(t.created_at)} UAE` },
                  { term: "Last customer message", value: t.last_customer_at ? `${formatUaeTime(t.last_customer_at)} UAE` : "—" },
                  { term: "Last reply", value: t.last_admin_at ? `${formatUaeTime(t.last_admin_at)} UAE` : "No reply yet" },
                ]}
              />
            </div>
          </Panel>
          <Panel title="Handling">
            <div className="p-4">
              <AdminControls ticketId={t.id} status={t.status} priority={t.priority} assigned={t.assigned_to} assignedToMe={t.assigned_to === me} />
            </div>
          </Panel>
        </aside>
      </div>
    </>
  );
}
