import Link from "next/link";
import { redirect } from "next/navigation";
import { WorkspaceSwitcher, type SwitcherWorkspace } from "@/components/app/workspace-switcher";
import { Logo, Notice } from "@/components/ui";
import { creditSummary } from "@/lib/credits/reports";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { can } from "@/lib/workspaces/authz";
import { initials, ROLE_LABELS, type Workspace, type Role } from "@/lib/workspaces/model";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";

const SOON = ["People", "Companies", "Local businesses", "Saved lists", "Exports"];

const toSwitcher = (w: Workspace, role: Role): SwitcherWorkspace => ({ id: w.id, name: w.name, initials: initials(w.name), role: ROLE_LABELS[role], suspended: w.status !== "active" });

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const { session, core, actor, controls, resolved } = await requireWorkspacePage();
  if (!session.user.name?.trim()) redirect("/onboarding");

  const all = resolved.all.map((m) => toSwitcher(m.workspace, m.role));
  const current = resolved.kind === "ok" ? toSwitcher(resolved.context.workspace, resolved.context.role) : toSwitcher(resolved.workspace, resolved.all.find((m) => m.workspace.id === resolved.workspace.id)!.role);
  const canCreate = await canCreateWorkspace(core, controls, actor.email);
  const role = resolved.kind === "ok" ? resolved.context.role : null;
  const credits = resolved.kind === "ok" && can(role, "credits.view") ? await creditSummary(core, resolved.context.workspace.id) : null;

  return (
    <div className="flex min-h-screen flex-col bg-white lg:flex-row">
      <aside aria-label="Product navigation" className="flex shrink-0 flex-col gap-5 border-b border-line bg-surface px-4 py-5 lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-e">
        <Link href="/app" aria-label="UAEGTM home" className="self-start">
          <Logo size={17} />
        </Link>
        <WorkspaceSwitcher current={current} all={all} canCreate={canCreate} />
        {credits && (
          <Link href="/app/credits" className="flex items-center justify-between gap-2 rounded border border-line bg-white px-3 py-2 text-sm hover:border-line-strong">
            <span className="text-muted">Credits</span>{" "}
            <span className="font-semibold tabular-nums">
              {credits.available.toLocaleString("en-US")}
              <span className="sr-only"> available</span>
              {credits.reserved > 0 && <span className="ms-1 text-xs font-normal text-muted">+{credits.reserved.toLocaleString("en-US")} reserved</span>}
            </span>
          </Link>
        )}
        <nav className="flex flex-wrap gap-1 lg:flex-col" aria-label="Workspace">
          {resolved.kind === "ok" && (
            <>
              <NavLink href="/app">Home</NavLink>
              <NavLink href="/app/people">People</NavLink>
              <NavLink href="/app/companies">Companies</NavLink>
              <NavLink href="/app/search">Local businesses</NavLink>
              {role && can(role, "credits.view") && <NavLink href="/app/credits">Credits &amp; usage</NavLink>}
              {role && can(role, "members.view") && <NavLink href="/app/settings/team">Team</NavLink>}
              <NavLink href="/app/settings">Settings</NavLink>
            </>
          )}
          {SOON.map((n) => (
            <span key={n} className="hidden items-center justify-between gap-3 rounded px-2.5 py-2 text-sm text-muted lg:flex">
              {n}
              <span className="text-xs">Soon</span>
            </span>
          ))}
        </nav>
        <div className="space-y-2 border-t border-line pt-4 lg:mt-auto">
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
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 lg:px-10">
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
      </main>
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded px-2.5 py-2 text-sm font-medium text-ink hover:bg-white">
      {children}
    </Link>
  );
}
