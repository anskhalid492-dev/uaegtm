// Data the admin editor needs besides the article: categories, every slug, uploaded images and live values.
import { loadPricing } from "@/lib/billing/public-pricing";
import type { Db } from "@/lib/db/types";
import { getContactEmail } from "@/lib/settings/contact";
import { adminCategories, listMedia, valuesFrom } from "./service";

export async function editorContext(core: Db, appEnv: string | undefined) {
  const [cats, slugs, media, pricing, contact] = await Promise.all([
    adminCategories(core),
    core.prepare("SELECT slug FROM help_articles ORDER BY slug").all<{ slug: string }>(),
    listMedia(core),
    loadPricing(core, appEnv),
    getContactEmail(core),
  ]);
  return {
    categories: cats.map((c) => ({ id: c.id, title: c.title })),
    slugs: slugs.results.map((s) => s.slug),
    media: media.map((m) => ({ id: m.id, alt: m.alt })),
    values: valuesFrom(pricing, contact),
  };
}
