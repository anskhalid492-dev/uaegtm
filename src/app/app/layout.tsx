import Link from "next/link";
import { redirect } from "next/navigation";
import { WorkspaceSwitcher, type SwitcherWorkspace } from "@/components/app/workspace-switcher";
import { AppShell, NavItem } from "@/components/patterns";
import { Credits, Logo, Notice } from "@/components/ui";
import { creditSummary } from "@/lib/credits/reports";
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
  const current = resolved.kind === "ok" ? toSwitcher(resolved.context.workspace, resolved.context.role) : toSwitcher(resolved.workspace, resolved.all.find((m) => m.workspace.id === resolved.workspace.id)!.role);
  const canCreate = await canCreateWorkspace(core, controls, actor.email);
  const role = resolved.kind === "ok" ? resolved.context.role : null;
  const credits = resolved.kind === "ok" && can(role, "credits.view") ? await creditSummary(core, resolved.context.workspace.id) : null;

  const sidebar = (
    <>
      <Link href="/app" aria-label="UAEGTM home" className="hidden self-start lg:block">
        <Logo size={17} />
      </Link>
      <WorkspaceSwitcher current={current} all={all} canCreate={canCreate} />
      {credits && (
        <Link href="/app/credits" className="flex items-center justify-between gap-2 rounded border border-line bg-white px-3 py-2 text-sm hover:border-line-strong">
          <span className="text-muted">Credits</span>{" "}
          <span className="font-semibold tabular-nums">
            <Credits value={credits.available} unit={false} />
            <span className="sr-only"> available</span>
            {credits.reserved > 0 && <span className="ms-1 text-xs font-normal text-muted">+{credits.reserved.toLocaleString("en-US")} reserved</span>}
          </span>
        </Link>
      )}
      <nav className="flex flex-col gap-0.5" aria-label="Workspace">
        {resolved.kind === "ok" && (
          <>
            <NavItem href="/app" exact>
              Home
            </NavItem>
            <NavItem href="/app/people">People</NavItem>
            <NavItem href="/app/companies">Companies</NavItem>
            <NavItem href="/app/search">Local businesses</NavItem>
            <NavItem href="/app/lists">Lists</NavItem>
            {role && can(role, "exports.create") && <NavItem href="/app/exports">Exports</NavItem>}
            {role && can(role, "credits.view") && <NavItem href="/app/credits">Credits &amp; usage</NavItem>}
            {role && can(role, "members.view") && <NavItem href="/app/settings/team">Team</NavItem>}
            <NavItem href="/app/settings" exact>
              Settings
            </NavItem>
          </>
        )}
      </nav>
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
      topBarEnd={
        credits ? (
          <Link href="/app/credits" className="rounded px-2 py-1 text-sm hover:bg-surface">
            <Credits value={credits.available} className="font-semibold" />
            <span className="sr-only"> available</span>
          </Link>
        ) : undefined
      }
    >
      {resolved.kind === "suspended" ? (
        <div className="max-w-2xl">
          <Notice tone="warn" title={`${resolved.workspace.name} is suspended`}>
            Nobody can use this workspace until UAEGTM reactivates it. If you think this is a mistake, contact the UAEGTM team.
            {all.some((w) => !w.suspended) ? " You can switch to another workspace from the menu." : ""}
          </Notice>
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}
