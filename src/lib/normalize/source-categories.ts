// Categories from the files' own category terms (C-164, founder 2027-01-01): every source term that no
// admin has mapped becomes a category of its own (e.g. "Used car dealer", "BMW dealer"), placed under an
// industry by simple keyword rules. An admin can rename, move or merge them later in Admin → Data
// management. Existing mappings (including "ignore") are never changed here.
//
// Ids and slugs are derived from the normalised term, so creating the same category twice (a retried
// step, two files with the same term) writes nothing new.

import type { Db, DbStatement } from "@/lib/db/types";
import { normalizeTerm, slugify } from "@/lib/reference/normalize";
import { buildCategoryIndex, type CategoryIndex } from "@/lib/reference/taxonomy";

const ACTOR = "source categories (C-164)";

/** Industry for a new category, by the first rule whose pattern matches the term (order matters). */
const RULES: [RegExp, string][] = [
  [/\b(car|auto|vehicle|motor|tyre|tire|garage|mechanic|driving school|truck|bike|motorcycle|dealer|toyota|nissan|bmw|audi|mercedes|lexus|honda|hyundai|kia|ford|porsche|ferrari|lamborghini|rolls|bentley|land rover|jeep|mitsubishi|volkswagen|chevrolet|mazda)\b/, "ind-automotive"],
  [/\b(dent|dental|orthodont|doctor|clinic|medical|hospital|pharma|optic|physio|therap|health|diagnos|laborator|radiolog|surgeon|surgery|pediatric|gyn|dermat|cardio|ortho|acupunct|chiropract|psych|nurs|veterin|animal hospital|pet clinic|ivf|fertility)\b/, "ind-healthcare"],
  [/\b(gym|fitness|yoga|pilates|martial|boxing|karate|taekwondo|sport|trainer|training center|crossfit|swim|tennis|golf|football|padel|dance|spa|massage|nutrition|wellness)\b/, "ind-fitness"],
  [/\b(beauty|salon|hair|barber|nail|cosmetic|makeup|perfume|skin care|lash|brow|wax|tattoo|henna)\b/, "ind-beauty"],
  [/\b(restaurant|cafe|coffee|bakery|bar|pub|lounge|hookah|shisha|food|kitchen|catering|diner|bistro|grill|pizza|burger|sushi|shawarma|juice|dessert|ice cream|tea|wine|hotel|resort|hostel|motel|inn|apartment hotel|guest house|eatery|buffet|steak|seafood|cuisine)\b/, "ind-hospitality"],
  [/\b(real estate|property|properties|apartment|villa|housing|condominium|estate agent|realtor|leasing)\b/, "ind-real-estate"],
  [/\b(construct|contractor|builder|building|civil|engineer|architect|interior|fit out|fit-out|renovat|plumb|electric|hvac|air condition|roofing|paint|flooring|carpent|joinery|steel|scaffold|concrete|landscap|pool)\b/, "ind-construction"],
  [/\b(school|college|university|academy|education|tutor|training|institute|nursery|kindergarten|day care|daycare|preschool|learning|course|language)\b/, "ind-education"],
  [/\b(bank|insurance|financ|accountant|accounting|audit|tax|exchange|loan|invest|broker|wealth|money|payment|credit)\b/, "ind-financial"],
  [/\b(software|it |information technology|computer|web|website|digital|seo|app|tech|internet|data|cyber|telecom|hosting|marketing|advertis|media|design agency|graphic|branding|social media)\b/, "ind-technology"],
  [/\b(shipping|courier|logistic|freight|cargo|warehouse|storage|moving|mover|transport|delivery|mail|post office|customs|trucking|packing)\b/, "ind-logistics"],
  [/\b(manufactur|factory|industrial|plant|fabricat|mill|foundry|producer|supplier|wholesale)\b/, "ind-manufacturing"],
  [/\b(lawyer|law firm|legal|attorney|notary|consult|advisor|recruit|employment|staffing|photograph|video|studio|event|printing|translation|business|corporate|management|agency|office|service)\b/, "ind-professional"],
  [/\b(store|shop|market|mall|boutique|retail|outlet|supermarket|grocery|jewel|furniture|clothing|fashion|electronics|mobile phone|florist|gift|toy|book|optical)\b/, "ind-retail"],
];

/**
 * Whether a source term can be a category: the files' category lists also carry page links
 * ("/help/currency_disclaimer.html") and tracking tokens ("2ahUKEwi…"), which must never become one.
 */
export function isCategoryTerm(term: string): boolean {
  const t = term.trim();
  if (t.length < 2 || t.length > 80) return false;
  if (/https?:|www\.|\.(html?|php|aspx?)\b|^\/|[=?<>{}[\]@]/i.test(t)) return false;
  if (!/[A-Za-z\u0600-\u06FF]/.test(t)) return false;
  if (!t.includes(" ") && t.length >= 14 && /\d/.test(t) && /[A-Za-z]/.test(t)) return false;
  return true;
}

/**
 * Removes categories this service created from junk terms (made before isCategoryTerm existed): the
 * businesses' links to them go, the categories become inactive and their mappings "ignore". Only
 * `src-` categories are touched; an admin's own are never changed. Returns the business ids to re-index.
 */
export async function retireJunkCategories(core: Db, local: Db): Promise<string[]> {
  const { results } = await core.prepare("SELECT id, name_en FROM taxonomy_nodes WHERE id LIKE 'src-%' AND status = 'active'").all<{ id: string; name_en: string }>();
  const junk = results.filter((n) => !isCategoryTerm(n.name_en)).map((n) => n.id);
  if (!junk.length) return [];
  const { results: locs } = await local.prepare("SELECT DISTINCT location_id FROM location_categories WHERE node_id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(junk)).all<{ location_id: string }>();
  const at = new Date().toISOString();
  await local.batch([local.prepare("DELETE FROM location_categories WHERE node_id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(junk))]);
  await core.batch([
    core.prepare("UPDATE category_mappings SET action = 'ignore', node_id = NULL, updated_at = ?, updated_by = ? WHERE node_id IN (SELECT value FROM json_each(?))").bind(at, ACTOR, JSON.stringify(junk)),
    core.prepare("UPDATE taxonomy_nodes SET status = 'inactive', updated_at = ?, updated_by = ? WHERE id IN (SELECT value FROM json_each(?))").bind(at, ACTOR, JSON.stringify(junk)),
  ]);
  return locs.map((l) => l.location_id);
}

export function industryFor(term: string): string {
  const t = ` ${term.toLowerCase()} `;
  for (const [re, id] of RULES) if (re.test(t)) return id;
  return "ind-other";
}

async function shortHash(s: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...h.slice(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Makes sure every term has a mapping: terms already mapped (or ignored) are left as they are; each
 * other term gets a new category with its own name and a mapping to it. Returns the updated index.
 */
export async function ensureSourceCategories(core: Db, terms: Iterable<string>, index?: CategoryIndex): Promise<CategoryIndex> {
  const idx = index ?? (await buildCategoryIndex(core));
  const fresh = new Map<string, string>();
  for (const raw of terms) {
    const term = raw.trim();
    if (!isCategoryTerm(term)) continue;
    const n = normalizeTerm(term);
    if (!n || idx.has(n) || fresh.has(n)) continue;
    fresh.set(n, term);
  }
  if (!fresh.size) return idx;
  const at = new Date().toISOString();
  const stmts: DbStatement[] = [];
  const created: [string, string][] = [];
  for (const [n, term] of fresh) {
    const h = await shortHash(n);
    const id = `src-${h}`;
    const slug = `${slugify(term) || "category"}-${h.slice(0, 6)}`.slice(0, 120);
    created.push([n, id]);
    stmts.push(
      core
        .prepare(
          "INSERT INTO taxonomy_nodes (id, parent_id, kind, name_en, slug, sort_order, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'category', ?, ?, 1000, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
        )
        .bind(id, industryFor(term), term, slug, at, ACTOR, at, ACTOR),
      core
        .prepare(
          "INSERT INTO category_mappings (id, term, term_normalized, action, node_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'map', ?, ?, ?, ?, ?) ON CONFLICT (scheme, term_normalized) DO NOTHING",
        )
        .bind(`map-${h}`, term, n, id, at, ACTOR, at, ACTOR),
    );
  }
  for (let i = 0; i < stmts.length; i += 100) await core.batch(stmts.slice(i, i + 100));
  // Re-read: a concurrent step or an admin may have mapped a term meanwhile (their mapping wins).
  const out = await buildCategoryIndex(core);
  for (const [n] of created) if (!out.has(n)) throw new Error(`Category for "${fresh.get(n)}" wasn't created.`);
  return out;
}
