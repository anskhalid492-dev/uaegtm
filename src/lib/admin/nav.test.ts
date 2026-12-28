import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_NAV, allNavItems, breadcrumbsFor, findNavItem } from "./nav";
import { listNotifications } from "./notifications";
import { navigationSearchProvider, runSearch } from "./search";

describe("admin navigation registry", () => {
  it("has every section requested in the brief", () => {
    expect(ADMIN_NAV.map((s) => s.label)).toEqual([
      "Overview",
      "Data management",
      "Data operations",
      "Customers & workspaces",
      "Credits & billing",
      "Product management",
      "Marketing & content",
      "System",
    ]);
  });

  it("uses unique slugs", () => {
    const slugs = allNavItems().map((i) => i.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("every planned item names its phase; every deferred item names its decision and what to use meanwhile", () => {
    for (const i of allNavItems()) {
      expect(i.purpose.length).toBeGreaterThan(10);
      if (i.status === "planned") expect(i.phase).toMatch(/^(Phase \d|W\d|Not scheduled$)/);
      if (i.status === "deferred") {
        expect(i.phase).toMatch(/^(C-\d+|Not built)$/);
        expect(i.meanwhile?.length).toBeGreaterThan(20);
      }
    }
  });

  it("subscriptions, Dodo Payments and data refresh are never shown as available (C-67 §9)", () => {
    for (const slug of ["subscriptions", "dodo-payments", "data-refresh"]) expect(findNavItem(slug)?.status).toBe("deferred");
  });

  it("only implemented pages are marked available", () => {
    const available = allNavItems().filter((i) => i.status === "available").map((i) => i.slug);
    expect(available).toEqual(["", "system-health", "data-overview", "data-profiling", "review-queue", "taxonomy", "geography", "local-businesses", "imports", "data-sources", "column-mapping", "duplicates", "jobs", "customers", "workspaces", "support", "credits", "billing", "data-access", "ai-integrations", "mcp", "google-sheets", "email-verification", "blog", "seo", "help", "press", "system-emails", "settings", "launch-controls", "audit-logs", "backups", "design-system"]);
    // "Available" must mean a real page exists, not the planned-section fallback.
    for (const slug of available) {
      expect(existsSync(join(__dirname, "../../app/admin/(panel)", slug, "page.tsx")), slug).toBe(true);
    }
  });

  it("builds breadcrumbs", () => {
    expect(breadcrumbsFor("/admin")).toEqual([{ label: "Admin" }, { label: "Dashboard" }]);
    expect(breadcrumbsFor("/admin/data-sources/new")).toEqual([
      { label: "Admin", href: "/admin" },
      { label: "Data operations" },
      { label: "Data sources", href: "/admin/data-sources" },
      { label: "New" },
    ]);
    expect(breadcrumbsFor("/admin/jobs/abc").at(-1)).toEqual({ label: "Details" });
    // Named sub-pages (W3.6 Billing).
    expect(breadcrumbsFor("/admin/billing/orders").slice(-2)).toEqual([{ label: "Billing", href: "/admin/billing" }, { label: "Orders" }]);
    expect(breadcrumbsFor("/admin/billing/payments/pay_1").slice(-2)).toEqual([{ label: "Payments", href: "/admin/billing/payments" }, { label: "Details" }]);
    expect(breadcrumbsFor("/admin/imports")).toEqual([
      { label: "Admin", href: "/admin" },
      { label: "Data operations" },
      { label: "Import center" },
    ]);
    expect(findNavItem("does-not-exist")).toBeUndefined();
    // Sidebar sub-destinations are real pages (the redesign shows them as expandable children).
    for (const i of allNavItems())
      for (const sub of Object.keys(i.subpages ?? {}).filter((k) => !i.menuSkip?.includes(k)))
        expect(existsSync(join(__dirname, "../../app/admin/(panel)", i.slug, sub, "page.tsx")), `${i.slug}/${sub}`).toBe(true);
  });
});

describe("admin search", () => {
  it("finds sections and labels planned ones", async () => {
    const res = await runSearch([navigationSearchProvider], "security");
    expect(res[0]).toMatchObject({ title: "Security", href: "/admin/security", badge: "Planned · Not scheduled" });
  });

  it("does not badge available sections", async () => {
    const res = await runSearch([navigationSearchProvider], "system health");
    expect(res[0]).toMatchObject({ title: "System health", href: "/admin/system-health" });
    expect(res[0].badge).toBeUndefined();
  });

  it("returns nothing for nonsense", async () => {
    expect(await runSearch([navigationSearchProvider], "zzqqxx")).toEqual([]);
  });
});

describe("admin notifications", () => {
  it("is empty when no sources are registered (never invented)", async () => {
    expect(await listNotifications()).toEqual([]);
  });

  it("merges sources newest first", async () => {
    const res = await listNotifications([
      { id: "a", list: async () => [{ id: "1", level: "info", title: "old", createdAt: "2026-01-01T00:00:00Z", read: false }] },
      { id: "b", list: async () => [{ id: "2", level: "error", title: "new", createdAt: "2026-02-01T00:00:00Z", read: false }] },
    ]);
    expect(res.map((n) => n.title)).toEqual(["new", "old"]);
  });
});
