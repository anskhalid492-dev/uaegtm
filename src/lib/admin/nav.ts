// Single source of truth for the admin navigation.
// `available` items have real, working pages. `planned` items only show a
// "not available yet" page naming the roadmap phase. Never show fake data.

export type NavStatus = "available" | "planned";

export type NavItem = {
  label: string;
  /** Path under /admin. "" = dashboard. */
  slug: string;
  status: NavStatus;
  /** Roadmap phase where this becomes available (planned items). */
  phase?: string;
  /** One plain sentence: what the section is for. */
  purpose: string;
};

export type NavSection = { label: string; items: NavItem[] };

export const ADMIN_NAV: NavSection[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", slug: "", status: "available", purpose: "Environment, build and system status at a glance." },
      { label: "System health", slug: "system-health", status: "available", purpose: "Check that the database, storage, cache and job queue are working." },
    ],
  },
  {
    label: "Data management",
    items: [
      { label: "Data overview", slug: "data-overview", status: "available", purpose: "Every dataset with record counts, review items and publication readiness." },
      { label: "Data profiling", slug: "data-profiling", status: "available", purpose: "Column-by-column profile of each import: completeness, types, damage, mapping, privacy and licence classes." },
      { label: "Review queue", slug: "review-queue", status: "available", purpose: "Unknown places, unmapped categories, damaged values, possible duplicates and branches, and restricted or personal columns." },
      { label: "Industries & categories", slug: "taxonomy", status: "available", purpose: "Industries, categories and how source category terms map to them." },
      { label: "Geographic management", slug: "geography", status: "available", purpose: "Emirates, cities, areas, neighbourhoods and free zones, with Arabic names and aliases." },
      { label: "B2B people", slug: "b2b-people", status: "planned", phase: "Phase 3.7", purpose: "Browse and edit decision-maker records." },
      { label: "B2B companies", slug: "b2b-companies", status: "planned", phase: "Phase 3.7", purpose: "Browse and edit company records." },
      { label: "Local businesses", slug: "local-businesses", status: "available", purpose: "Browse normalised local business records, their field history and contact types; correct fields." },
      { label: "Creators", slug: "creators", status: "planned", phase: "Phase 5", purpose: "Browse creator profiles once Creator Intelligence starts." },
    ],
  },
  {
    label: "Data operations",
    items: [
      { label: "Import center", slug: "imports", status: "available", purpose: "Upload files, map columns, profile, validate and import." },
      { label: "Data sources", slug: "data-sources", status: "available", purpose: "Register each database with its collection method and usage permission." },
      { label: "Field mapping", slug: "column-mapping", status: "available", purpose: "Saved, versioned field-mapping templates reused across imports." },
      { label: "Data quality", slug: "data-quality", status: "planned", phase: "Phase 3.1", purpose: "Quality trends across datasets over time (per-dataset quality is in Data profiling)." },
      { label: "Duplicates & branches", slug: "duplicates", status: "available", purpose: "Decide whether businesses that share a phone, domain, name or identifier are the same business, branches, or unrelated; every decision can be undone." },
      { label: "Verification center", slug: "verification", status: "planned", phase: "Phase 3", purpose: "Email and phone verification runs and results." },
      { label: "Data refresh", slug: "data-refresh", status: "planned", phase: "Phase 3", purpose: "Re-import sources and track what changed." },
      { label: "Background jobs", slug: "jobs", status: "available", purpose: "Queued and running work, retries and failures." },
      { label: "Export management", slug: "exports", status: "planned", phase: "Phase 3", purpose: "Customer exports, limits and audit trail." },
    ],
  },
  {
    label: "Customer management",
    items: [
      { label: "Customers", slug: "customers", status: "available", purpose: "Customer accounts, their workspaces, invitations, activity and internal notes." },
      { label: "Workspaces", slug: "workspaces", status: "available", purpose: "Workspaces, members and invitations; suspend or reactivate; technical limits." },
      { label: "Subscriptions", slug: "subscriptions", status: "planned", phase: "Phase 2", purpose: "Plans each workspace is on." },
      { label: "Reveals & exports", slug: "data-access", status: "available", purpose: "Switches and limits for contact reveals and exports, usage and settings history." },
      { label: "Credit management", slug: "credits", status: "available", purpose: "Balances, allocations, prices, transactions, reserved credits, failures, reconciliation, promotions, trials." },
    ],
  },
  {
    label: "Finance",
    items: [
      { label: "Transactions", slug: "transactions", status: "planned", phase: "Phase 2", purpose: "Payments across all providers." },
      { label: "Payment gateways", slug: "payment-gateways", status: "planned", phase: "Phase 2", purpose: "Stripe and Dodo Payments settings, status and webhooks." },
      { label: "Pricing plans", slug: "pricing-plans", status: "planned", phase: "Phase 2", purpose: "Plans, prices and credit packs." },
      { label: "Refunds", slug: "refunds", status: "planned", phase: "Phase 2", purpose: "Refund requests and outcomes." },
    ],
  },
  {
    label: "System",
    items: [
      { label: "General settings", slug: "settings", status: "available", purpose: "Platform-wide settings such as the official contact email." },
      { label: "Security", slug: "security", status: "planned", phase: "Phase 2", purpose: "Admin access, sessions and security review results." },
      { label: "Audit logs", slug: "audit-logs", status: "available", purpose: "Every administrative action, who did it and when." },
      { label: "Backup management", slug: "backups", status: "available", purpose: "Scheduled database backups, history, retention and restores." },
      { label: "Launch controls", slug: "launch-controls", status: "available", purpose: "Customer registration, sign-in methods, private beta, maintenance and launch status." },
      { label: "Design system", slug: "design-system", status: "available", purpose: "Colours, type and components used across the product, with their rules." },
      { label: "API configuration", slug: "api-config", status: "planned", phase: "Phase 3", purpose: "Third-party API connections such as email verification." },
      { label: "System emails", slug: "system-emails", status: "planned", phase: "Phase 2", purpose: "Transactional email templates and delivery status." },
    ],
  },
];

export const adminHref = (slug: string) => (slug ? `/admin/${slug}` : "/admin");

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
  const deeper = pathname.replace(/\/$/, "").split("/").length > 3;
  crumbs.push({ label: item.section }, { label: item.label, href: deeper ? adminHref(item.slug) : undefined });
  if (deeper) crumbs.push({ label: pathname.endsWith("/new") ? "New" : "Details" });
  return crumbs;
}
