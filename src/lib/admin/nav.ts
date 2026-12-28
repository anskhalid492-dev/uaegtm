// Single source of truth for the admin navigation. Never show fake data: planned and deferred items
// open a page that says so and nothing else.

import {
  MailCheck,
  Activity, BadgeCheck, Ban, BotMessageSquare, Building2, ClipboardCheck, Coins, CreditCard, Database, FileSearch, FolderInput, GitMerge, HardDrive, KeyRound, LayoutDashboard, ListChecks, Mail, MapPin, Network, Palette, Plug, Receipt, RefreshCw, Rocket, ScrollText, Settings, ShieldCheck, SlidersHorizontal, Store, Tags, Users, UserSquare, Workflow,
  type LucideIcon,
  FileSpreadsheet, LifeBuoy, BookOpen, Newspaper, SearchCheck, Megaphone } from "lucide-react";

/**
 * - available: a real, working page.
 * - planned: on the roadmap; the page says when (`phase`) and shows nothing else.
 * - deferred: a founder decision says it isn't being built now (`phase` names the decision). Never
 *   shown as available, never with placeholder data.
 */
export type NavStatus = "available" | "planned" | "deferred";

export type NavItem = {
  label: string;
  /** Path under /admin. "" = dashboard. */
  slug: string;
  status: NavStatus;
  /** Planned: roadmap phase ("Phase 3.7", "W3.6", "Not scheduled"). Deferred: the decision ("C-61"). */
  phase?: string;
  /** One plain sentence: what the section is for. */
  purpose: string;
  /** Deferred items: what to use meanwhile, in one sentence. */
  meanwhile?: string;
  icon: LucideIcon;
  /** Named sub-pages (second path segment → label), for breadcrumbs. */
  subpages?: Record<string, string>;
  /** Sub-pages that only have detail pages (no list of their own): breadcrumbs only, not in the sidebar. */
  menuSkip?: string[];
};

export type NavSection = { label: string; items: NavItem[] };

export const ADMIN_NAV: NavSection[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", slug: "", status: "available", icon: LayoutDashboard, purpose: "Environment, build and system status at a glance." },
      { label: "System health", slug: "system-health", status: "available", icon: Activity, purpose: "Check that the database, storage, cache and job queue are working." },
    ],
  },
  {
    label: "Data management",
    items: [
      { label: "Data overview", slug: "data-overview", status: "available", icon: Database, purpose: "Every dataset with record counts, review items and publication readiness." },
      { label: "Data profiling", slug: "data-profiling", status: "available", icon: FileSearch, purpose: "Column-by-column profile of each import: completeness, types, damage, mapping, privacy and licence classes." },
      { label: "Review queue", slug: "review-queue", status: "available", icon: ListChecks, purpose: "Unknown places, unmapped categories, damaged values, possible duplicates and branches, and restricted or personal columns." },
      { label: "Industries & categories", slug: "taxonomy", status: "available", icon: Tags, purpose: "Industries, categories and how source category terms map to them." },
      { label: "Geographic management", slug: "geography", status: "available", icon: MapPin, purpose: "Emirates, cities, areas, neighbourhoods and free zones, with Arabic names and aliases." },
      { label: "B2B people", slug: "b2b-people", status: "planned", phase: "Phase 3.7", icon: UserSquare, purpose: "Browse and edit decision-maker records." },
      { label: "B2B companies", slug: "b2b-companies", status: "planned", phase: "Phase 3.7", icon: Building2, purpose: "Browse and edit company records." },
      { label: "Local businesses", slug: "local-businesses", status: "available", icon: Store, purpose: "Browse normalised local business records, their field history and contact types; correct fields." },
      { label: "Creators", slug: "creators", status: "planned", phase: "Phase 5", icon: Users, purpose: "Browse creator profiles once Creator Intelligence starts." },
    ],
  },
  {
    label: "Data operations",
    items: [
      { label: "Import center", slug: "imports", status: "available", icon: FolderInput, purpose: "Upload files, map columns, profile, validate and import." },
      { label: "Data sources", slug: "data-sources", status: "available", icon: Network, purpose: "Register each database with its collection method and usage permission." },
      { label: "Field mapping", slug: "column-mapping", status: "available", icon: GitMerge, purpose: "Saved, versioned field-mapping templates reused across imports." },
      { label: "Data quality", slug: "data-quality", status: "planned", phase: "Not scheduled", icon: BadgeCheck, purpose: "Quality trends across datasets over time (per-dataset quality is in Data profiling)." },
      { label: "Duplicates & branches", slug: "duplicates", status: "available", icon: ClipboardCheck, purpose: "Decide whether businesses that share a phone, domain, name or identifier are the same business, branches, or unrelated; every decision can be undone." },
      { label: "Verification center", slug: "verification", status: "planned", phase: "Not scheduled", icon: ShieldCheck, purpose: "Email and phone verification runs and results, once a verification provider is chosen." },
      { label: "Data refresh", slug: "data-refresh", status: "deferred", phase: "Not built", icon: RefreshCw, purpose: "Scheduled re-imports of a source with a record of what changed.", meanwhile: "To refresh a source today, upload the new file as a new import in the Import center." },
      { label: "Background jobs", slug: "jobs", status: "available", icon: Workflow, purpose: "Queued and running work, retries and failures." },
    ],
  },
  {
    label: "Customers & workspaces",
    items: [
      { label: "Customers", slug: "customers", status: "available", icon: Users, purpose: "Customer accounts, their workspaces, invitations, activity and internal notes." },
      { label: "Workspaces", slug: "workspaces", status: "available", icon: Building2, purpose: "Workspaces, members and invitations; suspend or reactivate; technical limits.", subpages: { limits: "Workspace limits" } },
      { label: "Support", slug: "support", status: "available", icon: LifeBuoy, purpose: "Customer support requests: reply, add internal notes, set status, priority and who handles each request." },
    ],
  },
  {
    label: "Credits & billing",
    items: [
      { label: "Credit management", slug: "credits", status: "available", icon: Coins, purpose: "Balances, allocations, prices, transactions, reserved credits, failures, reconciliation, promotions, trials.", subpages: { transactions: "Transactions", pricing: "Prices", packs: "Credit packs", reserved: "Reserved", failures: "Failures", reconciliation: "Reconciliation", promotions: "Promotions", trials: "Trials", rules: "Allocation rules" } },
      { label: "Billing", slug: "billing", status: "available", icon: CreditCard, purpose: "Stripe test-mode status, orders, payments, refunds, disputes, reviews and payment events.", subpages: { orders: "Orders", payments: "Payments", reviews: "Reviews", events: "Payment events" } },
      { label: "Subscriptions", slug: "subscriptions", status: "deferred", phase: "C-61", icon: Ban, purpose: "Recurring plans for workspaces.", meanwhile: "Subscriptions are deferred: credits are granted by admins or bought as one-time test packs on staging." },
      { label: "Dodo Payments", slug: "dodo-payments", status: "deferred", phase: "C-64", icon: Receipt, purpose: "A second payment provider.", meanwhile: "Dodo Payments isn't integrated and can't be switched on. Stripe (test mode, staging only) is the only provider." },
    ],
  },
  {
    label: "Product management",
    items: [
      { label: "Reveals & exports", slug: "data-access", status: "available", icon: SlidersHorizontal, purpose: "Switches and limits for contact reveals and exports, usage, recent exports and settings history." },
      { label: "Habibi AI", slug: "ai-integrations", status: "available", icon: BotMessageSquare, purpose: "OpenAI and Google Gemini for Habibi: keys, models, connection tests, the active provider and daily message limits." },
      { label: "MCP", slug: "mcp", status: "available", icon: Plug, purpose: "AI assistant connections (Claude, ChatGPT): the on/off switch, allowed tools, limits, connections, usage and revocation." },
      { label: "Google Sheets", slug: "google-sheets", status: "available", icon: FileSpreadsheet, purpose: "Exports to customers' own Google Sheets: the on/off switch, setup status, deliveries and failures, refunds and connections." },
      { label: "Email verification", slug: "email-verification", status: "available", icon: MailCheck, purpose: "The email verification provider: API settings, encrypted key, response mapping, reveal policy, connection test and usage." },
    ],
  },
  {
    label: "Marketing & content",
    items: [
      { label: "Blog", slug: "blog", status: "available", icon: Newspaper, purpose: "The public Blog: write, review, schedule and publish articles, with SEO checks, revisions, topics, authors and images.", subpages: { articles: "Articles", categories: "Topics", tags: "Tags", authors: "Authors", media: "Media", seo: "SEO", settings: "Settings" } },
      { label: "SEO", slug: "seo", status: "available", icon: SearchCheck, purpose: "SEO for the whole public website: page metadata, audits, Search Console, keywords, links, sitemap, robots.txt, redirects and structured data.", subpages: { pages: "Pages", issues: "Issues", search: "Search Console", keywords: "Keywords", links: "Internal links", content: "Content", schema: "Structured data", sitemap: "Sitemap & robots", redirects: "Redirects", reports: "Reports" } },
      { label: "Help Center", slug: "help", status: "available", icon: BookOpen, purpose: "Help articles and categories: write, publish, schedule, revisions, feedback and settings.", subpages: { articles: "Articles", categories: "Categories", feedback: "Feedback", settings: "Settings" }, menuSkip: ["articles"] },
      { label: "Press & Media Kit", slug: "press", status: "available", icon: Megaphone, purpose: "The public /press page: brand assets, screenshots, videos, company descriptions and facts, results and the downloadable press kit ZIP, with approval before anything is public.", subpages: { assets: "Brand assets", screenshots: "Screenshots", videos: "Videos", company: "Company information", cases: "Results", packages: "Press kit ZIP" } },
      { label: "System emails", slug: "system-emails", status: "available", icon: Mail, purpose: "Every email UAEGTM sends: content, previews, test sends, switches for optional emails and the send log." },
    ],
  },
  {
    label: "System",
    items: [
      { label: "General settings", slug: "settings", status: "available", icon: Settings, purpose: "Every platform setting with its current value and where it is changed, plus the official contact email.", subpages: { platform: "Platform information", branding: "Branding & appearance", behaviour: "Platform behaviour", security: "Security & access", administrators: "Administrators & permissions", notifications: "Notifications", email: "Email configuration", billing: "Billing defaults", data: "Data & retention", integrations: "Integrations & API", localization: "Localization", seo: "SEO & website defaults", maintenance: "System maintenance" }, menuSkip: ["platform", "branding", "behaviour", "security", "administrators", "notifications", "email", "billing", "data", "integrations", "localization", "seo", "maintenance"] },
      { label: "Launch controls", slug: "launch-controls", status: "available", icon: Rocket, purpose: "Customer registration, sign-in methods, private beta, maintenance and launch status." },
      { label: "Audit logs", slug: "audit-logs", status: "available", icon: ScrollText, purpose: "Every administrative action, who did it and when." },
      { label: "Backup management", slug: "backups", status: "available", icon: HardDrive, purpose: "Scheduled database backups, history, retention and restores." },
      { label: "Security", slug: "security", status: "planned", phase: "Not scheduled", icon: KeyRound, purpose: "Admin access, sessions and security review results (one admin level for now, C-67)." },
      { label: "Design system", slug: "design-system", status: "available", icon: Palette, purpose: "Colours, type and components used across the product, with their rules." },
    ],
  },
];

export const adminHref = (slug: string) => (slug ? `/admin/${slug}` : "/admin");

/** The sidebar's children of an item: its own overview first, then every sub-page that has a list page. */
export function menuChildren(item: NavItem): Array<{ label: string; href: string }> {
  const subs = Object.entries(item.subpages ?? {}).filter(([k]) => !item.menuSkip?.includes(k));
  if (!subs.length) return [];
  return [{ label: "Overview", href: adminHref(item.slug) }, ...subs.map(([k, label]) => ({ label, href: `${adminHref(item.slug)}/${k}` }))];
}

export function allNavItems(): Array<NavItem & { section: string }> {
  return ADMIN_NAV.flatMap((s) => s.items.map((i) => ({ ...i, section: s.label })));
}

export function findNavItem(slug: string) {
  return allNavItems().find((i) => i.slug === slug);
}

/** Breadcrumb trail for an /admin pathname. */
export function breadcrumbsFor(pathname: string): Array<{ label: string; href?: string }> {
  const slug = pathname.replace(/^\/admin\/?/, "").split("/")[0] ?? "";
  const crumbs: Array<{ label: string; href?: string }> = [{ label: "Admin", href: "/admin" }];
  if (!slug) return [{ label: "Admin" }, { label: "Dashboard" }];
  const item = findNavItem(slug);
  if (!item) return crumbs;
  const parts = pathname.replace(/\/$/, "").split("/");
  const deeper = parts.length > 3;
  crumbs.push({ label: item.section }, { label: item.label, href: deeper ? adminHref(item.slug) : undefined });
  if (!deeper) return crumbs;
  const sub = item.subpages?.[parts[3]];
  if (sub) {
    crumbs.push({ label: sub, href: parts.length > 4 ? `${adminHref(item.slug)}/${parts[3]}` : undefined });
    if (parts.length > 4) crumbs.push({ label: "Details" });
    return crumbs;
  }
  crumbs.push({ label: pathname.endsWith("/new") ? "New" : "Details" });
  return crumbs;
}
