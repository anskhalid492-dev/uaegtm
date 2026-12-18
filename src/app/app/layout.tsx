import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, Coins, Download, House, List, Settings, Store, Users, UsersRound } from "lucide-react";
import { FeatureState } from "@/components/app/feature-state";
import { GlobalSearch } from "@/components/app/global-search";
import { WorkspaceSwitcher, type SwitcherWorkspace } from "@/components/app/workspace-switcher";
import { AppShell, NavItem } from "@/components/patterns";
import { Credits, Icon, Logo } from "@/components/ui";
import { creditSummary } from "@/lib/credits/reports";
import { getContactEmail } from "@/lib/settings/contact";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { can } from "@/lib/workspaces/authz";
import { initials, ROLE_LABELS, type Workspace, type Role } from "@/lib/workspaces/model";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";

const toSwitcher = (w: Workspace, role: Role): SwitcherWorkspace => ({ id: w.id, name: w.name, initials: initials(w.name), role: ROLE_LABELS[role], suspended: w.status !== "active" });

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const { session, core, actor, controls, resolved } = await requireWorkspacePage();
  if (!session.user.name?.trim()) redirect("/onboarding");

  const all = resolved.all.map((m) => toSwitcher(m.workspace, m.role));
  const current =
    resolved.kind === "ok" ? toSwitcher(resolved.context.workspace, resolved.context.role) : toSwitcher(resolved.workspace, resolved.all.find((m) => m.workspace.id === resolved.workspace.id)!.role);
  const canCreate = await canCreateWorkspace(core, controls, actor.email);
  const role = resolved.kind === "ok" ? resolved.context.role : null;
  const credits = resolved.kind === "ok" && can(role, "credits.view") ? await creditSummary(core, resolved.context.workspace.id) : null;
  // The support address is only needed when there is something to contact support about.
  const contact = resolved.kind === "suspended" || credits?.spendingBlocked ? await getContactEmail(core) : undefined;

  const sidebar = (
    <>
      <Link href="/app" aria-label="UAEGTM home" className="hidden self-start lg:block">
        <Logo size={17} />
      </Link>
      <WorkspaceSwitcher current={current} all={all} canCreate={canCreate} />
      {resolved.kind === "ok" && (
        <nav className="flex flex-col gap-4" aria-label="Workspace">
          <NavItem href="/app" exact icon={<Icon icon={House} />}>
            Home
          </NavItem>
          <NavGroup label="Search">
            <NavItem href="/app/people" icon={<Icon icon={Users} />}>
              People
            </NavItem>
            <NavItem href="/app/companies" icon={<Icon icon={Building2} />}>
              Companies
            </NavItem>
            <NavItem href="/app/search" icon={<Icon icon={Store} />}>
              Local businesses
            </NavItem>
          </NavGroup>
          <NavGroup label="Your work">
            <NavItem href="/app/lists" icon={<Icon icon={List} />}>
              Lists
            </NavItem>
            {role && can(role, "exports.create") && (
              <NavItem href="/app/exports" icon={<Icon icon={Download} />}>
                Exports
              </NavItem>
            )}
          </NavGroup>
          <NavGroup label="Workspace">
            {role && can(role, "credits.view") && (
              <NavItem href="/app/credits" icon={<Icon icon={Coins} />}>
                Credits &amp; usage
              </NavItem>
            )}
            {role && can(role, "members.view") && (
              <NavItem href="/app/settings/team" icon={<Icon icon={UsersRound} />}>
                Team
              </NavItem>
            )}
            <NavItem href="/app/settings" exact icon={<Icon icon={Settings} />}>
              Settings
            </NavItem>
          </NavGroup>
        </nav>
      )}
      <div className="mt-auto space-y-2 border-t border-line pt-4">
        <p className="truncate text-sm font-medium" title={session.user.email}>
          {session.user.name}
        </p>
        <p className="truncate text-xs text-muted">{session.user.email}</p>
        <div className="flex gap-3 text-sm">
          <Link href="/app/account" className="text-muted hover:text-ink">
            Account
          </Link>
          <SignOutButton />
        </div>
      </div>
    </>
  );

  return (
    <AppShell
      sidebar={sidebar}
      brand={
        <Link href="/app" aria-label="UAEGTM home" className="inline-flex">
          <Logo size={15} />
        </Link>
      }
      search={resolved.kind === "ok" ? <GlobalSearch className="w-full" /> : undefined}
      topBarEnd={
        credits ? (
          <Link
            href="/app/credits"
            className="flex items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-surface"
            aria-label={`${credits.available.toLocaleString("en-US")} ${credits.available === 1 ? "credit" : "credits"} available${credits.reserved > 0 ? `, ${credits.reserved.toLocaleString("en-US")} reserved` : ""}`}
          >
            <Icon icon={Coins} className="text-brand-green" />
            <span className="font-semibold tabular-nums">
              <Credits value={credits.available} />
            </span>
            {credits.reserved > 0 && <span className="hidden text-xs text-muted sm:inline">+{credits.reserved.toLocaleString("en-US")} reserved</span>}
          </Link>
        ) : undefined
      }
    >
      {resolved.kind === "suspended" ? (
        <FeatureState kind="suspended" workspace={resolved.workspace.name} contact={contact}>
          {all.some((w) => !w.suspended) ? "You can switch to another workspace from the menu." : null}
        </FeatureState>
      ) : (
        <>
          {credits?.spendingBlocked && (
            <div className="mb-6">
              <FeatureState kind="spending_blocked" contact={contact} />
            </div>
          )}
          {children}
        </>
      )}
    </AppShell>
  );
}

function NavGroup({ label, children }: { label: string; children: React.ReactNode }) {
  const id = `nav-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-0.5">
      <p id={id} className="px-2.5 pb-1 text-xs font-medium text-muted">
        {label}
      </p>
      {children}
    </div>
  );
}
