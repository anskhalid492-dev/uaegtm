import { AccessDenied } from "@/components/admin/access-denied";
import { RowManager, TextEditor } from "@/components/admin/press/press-admin";
import { PressTabs } from "@/components/admin/press/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import * as press from "@/lib/press/service";

// Admin → Marketing → Press & Media Kit → Company information (C-144).
export const dynamic = "force-dynamic";

export default async function Page() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [t, f, p, shots] = await Promise.all([press.texts(core), press.facts(core), press.products(core), press.items(core, { kinds: ["screenshot"] })]);
  return (
    <>
      <PageHeader title="Company information" description="Descriptions, facts and product areas. Write only what is verified: no founding dates, headcounts, customer numbers or other figures until they are confirmed." />
      <PressTabs current="company" />
      <div className="space-y-5">
        {press.TEXT_KEYS.map((k) => <TextEditor key={k} k={k} text={t[k]} limit={press.TEXT_LIMIT[k]} />)}
      </div>
      <p className="mt-8 text-sm text-muted">Availability and the press contact are shown automatically from Launch controls and the contact address in General settings.</p>
      <div className="mt-4"><RowManager kind="fact" rows={f} title="Company facts" addLabel="Add a fact" /></div>
      <div className="mt-10"><RowManager kind="product" rows={p} screenshots={shots} title="Product areas" addLabel="Add a product area" /></div>
    </>
  );
}
