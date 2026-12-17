import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { Breadcrumbs, Notice, PageHeader, Panel } from "@/components/ui";
import { capital, DerivedValue, Facts, functionLabel, OnFileList, PeopleList, seenDate, seniorityLabel } from "@/components/b2b/profile-parts";
import { loadProfile } from "@/lib/b2b/profile-load";
import { ContactPanelFields } from "@/components/b2b/contact-panel";
import { ProfileLists } from "@/components/lists/profile-lists";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact · UAEGTM" };

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const r = await loadProfile("person", id, { userId: actor.userId, workspaceId: context.workspace.id });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="person" back={{ href: "/app/people", label: "Back to People" }} />;
  const p = r.value;
  const emirates = new Map((await core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>()).results.map((e) => [e.code, e.name_en]));
  const place = [p.city, p.emirate ? emirates.get(p.emirate) : null, p.country].filter(Boolean).join(", ");
  return (
    <div className="space-y-6">
      <Breadcrumbs collapse="parent" items={[{ label: "People", href: "/app/people" }, { label: p.name }]} />
      <PageHeader title={p.name} description={[p.title, p.company?.name].filter(Boolean).join(" at ") || undefined} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Profile">
            <Facts
              rows={[
                ["Job title", p.title],
                ["Seniority", <DerivedValue key="s" d={p.seniority} label={seniorityLabel(p.seniority.value)} />],
                ["Job function", <DerivedValue key="f" d={p.function} label={functionLabel(p.function.value)} />],
                ["Department", p.department ? capital(p.department) : null],
                ["Location", place || null],
                ["In this role since", `${seenDate(p.roleSeenFrom)} (first seen in our data)`],
                ["Last seen in our data", seenDate(p.lastSeenAt)],
              ]}
            />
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
              <PeopleList people={p.colleagues} total={p.colleaguesTotal} empty="No other published people at this company." />
            </Panel>
          )}
        </div>
        <div className="space-y-6">
          <ProfileLists core={core} actor={actor} workspaceId={context.workspace.id} refId={`b2b:${p.id}`} kind="people" />
          <Panel title="Contact details" description="Shown partly hidden until your workspace unlocks them.">
            <ContactPanelFields
              core={core}
              workspaceId={context.workspace.id}
              refId={`b2b:${p.id}`}
              labels={{ email: p.onFile.personalEmail && !p.onFile.workEmail ? "Personal email" : "Work email", phone: "Direct phone" }}
              fallback={<OnFileList items={[["Work email", p.onFile.workEmail], ["Personal email", p.onFile.personalEmail], ["Direct phone", p.onFile.directPhone]]} />}
            />
            <OnFileList
              items={[
                ["LinkedIn profile", p.onFile.linkedin],
                ["Company phone (switchboard)", p.onFile.companyPhone],
              ]}
            />
            {p.emailStatusSource && <p className="mt-3 text-xs text-muted">The source reported this email as &ldquo;{p.emailStatusSource}&rdquo;. That is the source&rsquo;s claim; we haven&rsquo;t verified it.</p>}
          </Panel>
          {p.company && (
            <Panel title="Company">
              <p className="text-sm">
                <Link href={`/app/companies/${p.company.id}`} className="font-medium text-brand-green hover:underline">
                  {p.company.name}
                </Link>
              </p>
              <Facts
                rows={[
                  ["Domain", p.company.domain],
                  ["Industry", p.company.industry ? capital(p.company.industry) : null],
                  ["Size", p.company.sizeBand ? `${p.company.sizeBand} employees` : null],
                  ["Headquarters", p.company.hqEmirate ? (emirates.get(p.company.hqEmirate) ?? p.company.hqEmirate) : p.company.hqCountry],
                ]}
              />
            </Panel>
          )}
          <Notice tone="info">Seniority and job function marked &ldquo;from job title&rdquo; are read from the title by our rules, not stated by the source.</Notice>
        </div>
      </div>
    </div>
  );
}
