// Request-scoped context for the public Help Center pages: the core DB, settings, the live values articles
// use, and the site frame's links. Cached per request so the page and its metadata read the database once.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cache } from "react";
import { loadPricing } from "@/lib/billing/public-pricing";
import type { Db } from "@/lib/db/types";
import { appBase } from "@/lib/hosts";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";
import { DEFAULT_SETTINGS, getSettings, isOpen, valuesFrom, type HelpSettings } from "./service";
import type { Values } from "./markdown";

export const SITE = "https://uaegtm.com";

export type HelpContext = { core: Db | null; settings: HelpSettings; open: boolean; app: string; contactEmail: string; values: () => Promise<Values> };

export const helpContext = cache(async (): Promise<HelpContext> => {
  const { env } = await getCloudflareContext({ async: true });
  const core = (env as unknown as { DB?: Db }).DB ?? null;
  const appEnv = (env as unknown as { APP_ENV?: string }).APP_ENV;
  const [settings, contactEmail] = core ? await Promise.all([getSettings(core), getContactEmail(core)]) : [DEFAULT_SETTINGS, DEFAULT_CONTACT_EMAIL];
  let values: Promise<Values> | null = null;
  return {
    core, settings, open: !!core && isOpen(settings), app: appBase(env), contactEmail,
    values: () => (values ??= loadPricing(core ?? undefined, appEnv).then((p) => valuesFrom(p, contactEmail))),
  };
});

/** robots for a Help page: follows the indexing setting; search results are never indexed. */
export const robotsFor = (s: HelpSettings, index = true) => (s.indexing && index ? undefined : { index: false, follow: true });
export const minutes = (words: number) => Math.max(1, Math.round(words / 200));
export const dateText = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });
