import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { RecordHeader } from "@/components/app/record-header";
import { ContactPanelFields } from "@/components/b2b/contact-panel";
import { FlagLabel } from "@/components/search/cells";
import { capital, DerivedValue, Facts, functionLabel, OnFileList, PeopleList, placeLabel, seenDate, seniorityLabel } from "@/components/b2b/profile-parts";
import { SaveButton } from "@/components/lists/list-controls";
import { ProfileLists } from "@/components/lists/profile-lists";
import { DetailLayout } from "@/components/patterns";
import { Panel } from "@/components/ui";
import { loadProfile } from "@/lib/b2b/profile-load";
import { listContext } from "@/lib/lists/service";
import { initials } from "@/lib/workspaces/model";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { ContactRound, Mail, Phone, PhoneCall } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact · UAEGTM" };

// A published contact. Everything comes from the profile loader (published, not withdrawn, privacy
// checked); contact values come masked from the server unless this workspace unlocked them.
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const r = await loadProfile("person", id, { userId: actor.userId, workspaceId: ws });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="person" back={{ href: "/app/people", label: "Back to People" }} />;
  const p = r.value;
  const ref = `b2b:${p.id}`;
  const [emirateRows, lists] = await Promise.all([core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>(), listContext(core, actor, ws, ref)]);
  const emirates = new Map(emirateRows.results.map((e) => [e.code, e.name_en]));
  const place = placeLabel([p.city, p.emirate ? emirates.get(p.emirate) : null, p.country]);
  const placeFlag = p.emirate ? "AE" : p.country;

  return (
    <DetailLayout
      header={
        <RecordHeader
          crumbs={[{ label: "People", href: "/app/people" }, { label: p.name }]}
          title={p.name}
          avatar={initials(p.name)}
          subtitle={
            p.title || p.company ? (
              <>
                {p.title}
                {p.title && p.company && " at "}
                {p.company && (
                  <Link href={`/app/companies/${p.company.id}`} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                    {p.company.name}
                  </Link>
                )}
              </>
            ) : null
          }
          facts={[seniorityLabel(p.seniority.value), functionLabel(p.function.value), place || null]}
          actions={<SaveButton workspaceId={ws} refId={ref} saved={lists.saved} />}
        />
      }
      aside={
        <>
          <ProfileLists workspaceId={ws} refId={ref} kind="people" inLists={lists.inLists} options={lists.options} />
          {p.company && (
            <Panel title="Company">
              <p className="mb-3 text-sm">
                <Link href={`/app/companies/${p.company.id}`} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                  {p.company.name}
                </Link>
              </p>
              <Facts
                rows={[
                  ["Domain", p.company.domain],
                  ["Industry", p.company.industry ? capital(p.company.industry) : null],
                  ["Size", p.company.sizeBand ? `${p.company.sizeBand} employees` : null],
                  ["Headquarters", p.company.hqEmirate ? <FlagLabel label={emirates.get(p.company.hqEmirate) ?? p.company.hqEmirate} code="AE" /> : p.company.hqCountry ? <FlagLabel label={placeLabel([p.company.hqCountry])} code={p.company.hqCountry} /> : null],
                ]}
              />
            </Panel>
          )}
        </>
      }
    >
      <Panel title="Contact details" description="Values stay partly hidden until your workspace reveals them. You see the cost first; nothing is charged until you confirm.">
        <ContactPanelFields
          core={core}
          workspaceId={ws}
          refId={ref}
          labels={{ email: p.onFile.personalEmail && !p.onFile.workEmail ? "Personal email" : "Work email", phone: "Direct phone" }}
          fallback={
            <OnFileList
              items={[
                ["Work email", p.onFile.workEmail, Mail],
                ["Personal email", p.onFile.personalEmail, Mail],
                ["Direct phone", p.onFile.directPhone, Phone],
              ]}
            />
          }
        />
        <OnFileList
          items={[
            ["LinkedIn profile", p.onFile.linkedin, ContactRound],
            ["Company phone (switchboard)", p.onFile.companyPhone, PhoneCall],
          ]}
        />
        {p.emailStatusSource && (
          <p className="mt-3 text-xs text-muted">
            Email status, as reported by the source: &ldquo;{p.emailStatusSource}&rdquo;. That is the source&rsquo;s claim; we haven&rsquo;t verified it.
          </p>
        )}
      </Panel>
      <Panel title="Profile">
        <Facts
          rows={[
            ["Job title", p.title],
            ["Seniority", <DerivedValue key="s" d={p.seniority} label={seniorityLabel(p.seniority.value)} />],
            ["Job function", <DerivedValue key="f" d={p.function} label={functionLabel(p.function.value)} />],
            ["Department", p.department ? capital(p.department) : null],
            ["Location", place ? <FlagLabel label={place} code={placeFlag} /> : null],
            ["Seen in this role since", `${seenDate(p.roleSeenFrom)} (first seen in our data)`],
            ["Last seen in our data", seenDate(p.lastSeenAt)],
          ]}
        />
        <p className="mt-4 text-xs text-muted">Seniority and job function marked &ldquo;from job title&rdquo; are read from the title by our rules, not stated by the source.</p>
      </Panel>
      {p.history.length > 0 && (
        <Panel title="Earlier roles" description="Dates are when our data showed each role, not when the person joined or left.">
          <ul className="divide-y divide-line text-sm">
            {p.history.map((h) => (
              <li key={h.seenFrom} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  {h.title ?? "Role"}
                  {h.companyName && (
                    <>
                      {" at "}
                      <Link href={`/app/companies/${h.companyId}`} className="text-brand-green hover:underline">
                        {h.companyName}
                      </Link>
                    </>
                  )}
                </span>
                <span className="text-muted">
                  {seenDate(h.seenFrom)} – {seenDate(h.seenUntil)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {p.company && (
        <Panel title={`Other people at ${p.company.name}`}>
          <PeopleList
            people={p.colleagues}
            total={p.colleaguesTotal}
            empty="No other published people at this company."
            searchHref={p.colleaguesTotal > 0 ? `/app/people?company=${p.company.id}` : undefined}
          />
        </Panel>
      )}
    </DetailLayout>
  );
}
