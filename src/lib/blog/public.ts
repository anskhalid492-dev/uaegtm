// Request-scoped context for the public Blog pages (C-141): the core DB, settings and the site frame's links.
// Cached per request so a page and its metadata read the settings once.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cache } from "react";
import type { Db } from "@/lib/db/types";
import { appBase } from "@/lib/hosts";
import { LEGAL_PAGES } from "@/lib/legal/pages";
import { LIVE_PATHS } from "@/lib/marketing/site-map";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";
import { DEFAULT_SETTINGS, getSettings, type BlogSettings } from "./service";

export const SITE = "https://uaegtm.com";
export type BlogContext = { core: Db | null; settings: BlogSettings; open: boolean; app: string; contactEmail: string };

export const blogContext = cache(async (): Promise<BlogContext> => {
  const { env } = await getCloudflareContext({ async: true });
  const core = (env as unknown as { DB?: Db }).DB ?? null;
  const [settings, contactEmail] = core ? await Promise.all([getSettings(core), getContactEmail(core)]) : [DEFAULT_SETTINGS, DEFAULT_CONTACT_EMAIL];
  return { core, settings, open: !!core && settings.open, app: appBase(env), contactEmail };
});

/** Pages a writer may link to (internal link checks and the editor's link picker). */
export const SITE_PATHS = new Set([...LIVE_PATHS, ...LEGAL_PAGES.map((p) => p.path), "/blog"]);

/** robots for a Blog page: follows the indexing setting; `index` false for search results and thin pages. */
export const robotsFor = (s: BlogSettings, index = true) => (s.indexing && index ? undefined : { index: false, follow: true });
export { dateText, mediaSrc } from "./format";
