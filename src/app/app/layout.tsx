import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Building2,
  Coins,
  Gem,
  Download,
  House,
  List,
  Settings,
  Store,
  Users,
  UsersRound,
} from "lucide-react";
import { FeatureState } from "@/components/app/feature-state";
import { ListsNav } from "@/components/app/lists-nav";
import {
  WorkspaceSwitcher,
  type SwitcherWorkspace,
} from "@/components/app/workspace-switcher";
import { AppShell, NavItem } from "@/components/patterns";
import { Credits, Icon, Logo } from "@/components/ui";
import { creditSummary } from "@/lib/credits/reports";
import { getContactEmail } from "@/lib/settings/contact";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { can } from "@/lib/workspaces/authz";
import {
  initials,
  ROLE_LABELS,
  type Workspace,
  type Role,
} from "@/lib/workspaces/model";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { SkylineArt } from "@/components/app/skyline-art";
import { getPreferences } from "@/lib/account/preferences";
import { TimePrefsProvider } from "@/components/app/time-prefs";
import { AccountMenu, Avatar } from "./account-menu";

export const dynamic = "force-dynamic";

const toSwitcher = (w: Workspace, role: Role): SwitcherWorkspace => ({
  id: w.id,
  name: w.name,
  initials: initials(w.name),
  role: ROLE_LABELS[role],
  suspended: w.status !== "active",
});

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, core, actor, controls, resolved } =
    await requireWorkspacePage();
  if (!session.user.name?.trim()) redirect("/onboarding");
  // First-time setup must be finished (it resumes where the person stopped).
  const prefs = await getPreferences(core, actor.userId);
  if (!prefs.onboardingCompletedAt) redirect("/onboarding");

  const all = resolved.all.map((m) => toSwitcher(m.workspace, m.role));
  const current =
    resolved.kind === "ok"
      ? toSwitcher(resolved.context.workspace, resolved.context.role)
      : toSwitcher(
          resolved.workspace,
          resolved.all.find((m) => m.workspace.id === resolved.workspace.id)!
            .role,
        );
  const canCreate = await canCreateWorkspace(core, controls, actor.email);
  const role = resolved.kind === "ok" ? resolved.context.role : null;
  const credits =
    resolved.kind === "ok" && can(role, "credits.view")
      ? await creditSummary(core, resolved.context.workspace.id)
      : null;
  // The support address is only needed when there is something to contact support about.
  const supportEmail = await getContactEmail(core);
  const contact =
    resolved.kind === "suspended" || credits?.spendingBlocked
      ? supportEmail
      : undefined;

  // Credits stay visible on every page: top right (founder, 2026-12-18), beside the account.
  const creditsPill = credits ? (
    <Link
      href="/app/credits"
      className="flex h-10 items-center gap-2 rounded-lg bg-brand-green-tint px-3.5 text-sm font-semibold text-brand-green-hover hover:bg-[#d8ecdf]"
      aria-label={`${credits.available.toLocaleString("en-US")} ${credits.available === 1 ? "credit" : "credits"} available${credits.reserved > 0 ? `, ${credits.reserved.toLocaleString("en-US")} reserved` : ""}`}
    >
      <Icon icon={Gem} className="h-[18px] w-[18px] text-brand-green" />
      <span className="tabular-nums">
        <Credits value={credits.available} unit={false} />
      </span>{" "}
      <span className="max-sm:hidden">
        {credits.available === 1 ? "Credit" : "Credits"}
      </span>
      {credits.reserved > 0 && (
        <span className="hidden text-xs font-normal text-muted xl:inline">
          +{credits.reserved.toLocaleString("en-US")} reserved
        </span>
      )}
    </Link>
  ) : null;

  const sidebar = (
    <>
      <div className="hidden self-start px-1 pt-0.5 lg:block">
        <Link href="/app" aria-label="UAEGTM home" className="block rounded-md">
          <Logo size={21} />
        </Link>
        <p className="mt-1.5 ps-0.5 text-[11.5px] font-medium tracking-[0.01em] text-[#5a615e]">
          UAE business intelligence
        </p>
      </div>
      <WorkspaceSwitcher current={current} all={all} canCreate={canCreate} />
      {resolved.kind === "ok" && (
        <nav className="flex flex-col gap-3" aria-label="Workspace">
          <NavItem tone="app" href="/app" exact icon={<Icon icon={House} />}>
            Home
          </NavItem>
          <NavGroup label="Search &amp; discover">
            <NavItem tone="app" href="/app/people" icon={<Icon icon={Users} />}>
              People
            </NavItem>
            <NavItem
              tone="app"
              href="/app/companies"
              icon={<Icon icon={Building2} />}
            >
              Companies
            </NavItem>
            <NavItem tone="app" href="/app/search" icon={<Icon icon={Store} />}>
              Local businesses
            </NavItem>
          </NavGroup>
          <NavGroup label="Your work">
            <Suspense fallback={<NavItem tone="app" href="/app/lists" icon={<Icon icon={List} />}>Lists</NavItem>}>
              <ListsNav />
            </Suspense>
            {role && can(role, "exports.create") && (
              <NavItem
                tone="app"
                href="/app/exports"
                icon={<Icon icon={Download} />}
              >
                Exports
              </NavItem>
            )}
          </NavGroup>
          <NavGroup label="Workspace">
            {role && can(role, "credits.view") && (
              <NavItem
                tone="app"
                href="/app/credits"
                icon={<Icon icon={Coins} />}
              >
                Credits &amp; usage
              </NavItem>
            )}
            {role && can(role, "members.view") && (
              <NavItem
                tone="app"
                href="/app/settings/team"
                icon={<Icon icon={UsersRound} />}
              >
                Team
              </NavItem>
            )}
            <NavItem
              tone="app"
              href="/app/settings"
              except={["/app/settings/team"]}
              icon={<Icon icon={Settings} />}
            >
              Settings
            </NavItem>
          </NavGroup>
        </nav>
      )}
      <SkylineArt className="mt-auto h-14 w-full shrink-0 text-[#9fd3b4]" />
      <div className="-mx-4 -mt-5 border-t border-line px-2 pb-3 pt-2">
        <AccountMenu
          userId={actor.userId}
          name={session.user.name ?? ""}
          email={session.user.email}
          role={role ? ROLE_LABELS[role] : null}
          hasAvatar={prefs.hasAvatar}
          canTeam={Boolean(role && can(role, "members.view"))}
          contactEmail={supportEmail}
        />
      </div>
    </>
  );

  return (
    <TimePrefsProvider value={prefs.time}>
      <AppShell
        sidebar={sidebar}
        brand={
          <Link href="/app" aria-label="UAEGTM home" className="inline-flex">
            <Logo size={15} />
          </Link>
        }
        topBarEnd={
          <div className="flex items-center gap-2">
            {creditsPill}
            <Link
              href="/app/settings/profile"
              className="hidden h-10 items-center gap-2 rounded-lg pe-2 ps-1 text-sm font-semibold hover:bg-surface sm:flex"
            >
              <Avatar
                userId={actor.userId}
                name={session.user.name || session.user.email}
                hasAvatar={prefs.hasAvatar}
                size={32}
              />
              <span className="max-w-32 truncate max-lg:sr-only">
                <span className="sr-only">Account: </span>
                {session.user.name?.trim().split(/\s+/)[0]}
              </span>
            </Link>
          </div>
        }
      >
        {resolved.kind === "suspended" ? (
          <FeatureState
            kind="suspended"
            workspace={resolved.workspace.name}
            contact={contact}
          >
            {all.some((w) => !w.suspended)
              ? "You can switch to another workspace from the menu."
              : null}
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
    </TimePrefsProvider>
  );
}

function NavGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const id = `nav-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-0.5">
      <p
        id={id}
        className="px-3 pb-1 pt-1 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6b746f]"
      >
        {label}
      </p>
      {children}
    </div>
  );
}
