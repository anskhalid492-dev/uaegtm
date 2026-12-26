// Shared bits for the Admin → Blog pages (C-141): status names and tones, and what the editor needs.
import type { StatusTone } from "@/components/ui";
import type { Db } from "@/lib/db/types";
import { LEGAL_PAGES } from "@/lib/legal/pages";
import { COMPARE_PAGES, HELP_PAGE, INDEX_PAGES, INDUSTRY_PAGES, INTEGRATIONS_PAGE, LOCATION_PAGES, MCP_PAGE, OPPORTUNITY_PAGE, PRICING_PAGE, PRODUCT_PAGES, PROFESSIONAL_PAGES, USE_CASE_INDEX, USE_CASE_PAGES } from "@/lib/marketing/site-map";
import { authors, categories, liveArticles, tags, type Status } from "./service";

export const STATUS_LABEL: Record<Status, string> = { draft: "Draft", review: "In review", scheduled: "Scheduled", published: "Published", unpublished: "Unpublished", archived: "Archived" };
export const STATUS_TONE: Record<Status, StatusTone> = { draft: "neutral", review: "info", scheduled: "info", published: "ok", unpublished: "warn", archived: "neutral" };

export async function editorContext(core: Db) {
  const [cats, tgs, auths, live] = await Promise.all([categories(core), tags(core), authors(core), liveArticles(core)]);
  return {
    categories: cats.map((c) => ({ id: c.id, title: c.title })),
    tags: tgs.map((t) => ({ id: t.id, name: t.name })),
    authors: auths.map((a) => ({ id: a.id, name: a.name })),
    live,
  };
}

/** Live website pages a writer can link to from the editor's link picker (only pages that exist). */
export const LINKABLE_PAGES = [
  { label: "Home", href: "/" },
  ...[...PRODUCT_PAGES, OPPORTUNITY_PAGE, PRICING_PAGE, INTEGRATIONS_PAGE, MCP_PAGE, HELP_PAGE, ...INDEX_PAGES, ...INDUSTRY_PAGES, ...PROFESSIONAL_PAGES, ...LOCATION_PAGES, USE_CASE_INDEX, ...USE_CASE_PAGES, ...COMPARE_PAGES].filter((p) => p.live).map((p) => ({ label: p.label, href: p.path })),
  ...LEGAL_PAGES.map((p) => ({ label: p.label, href: p.path })),
].map((p) => ({ ...p, kind: "page" as const }));
