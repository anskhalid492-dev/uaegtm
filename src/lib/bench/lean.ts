// Phase 3.2 benchmark: a deterministic, entirely synthetic Local Business dataset of any size, and a
// bulk loader that writes exactly the rows production writes for a published business (the
// `locations` row and the search index), so measured costs carry over. Nothing here is real data
// (C-49): names are built from invented syllables and generic words, websites use reserved
// `.example` domains, and contact values are never generated (search stores presence flags only).
//
// Distributions are deliberately uneven, like real UAE data: most businesses in Dubai, a few popular
// categories, popular areas, missing fields, about 2% duplicate listings.

import type { Db, DbStatement } from "@/lib/db/types";
import { normalizeName } from "@/lib/reference/normalize";
import { FLAG_BITS, termsOf, versionBump, type Flag, type IndexDoc } from "@/lib/search/local-index";

export const BENCH_SOURCE = "src_benchmark_synthetic";

function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Index in [0, n) with probability ∝ 1/(i+1)^s (popular items first). */
function zipfTable(n: number, s: number): number[] {
  const w = Array.from({ length: n }, (_, i) => 1 / Math.pow(i + 1, s));
  const total = w.reduce((a, b) => a + b, 0);
  let acc = 0;
  return w.map((x) => (acc += x / total));
}
const draw = (cdf: number[], r: number) => {
  let lo = 0;
  let hi = cdf.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cdf[mid] < r) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};
const weighted = <T,>(items: [T, number][]) => {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let acc = 0;
  const cdf = items.map(([, w]) => (acc += w / total));
  return (r: number) => items[draw(cdf, r)][0];
};

// ── Reference data (synthetic ids; category names are ordinary English/Arabic words) ──
const INDUSTRIES: [string, string, string[]][] = [
  ["food", "Food and drink", ["Restaurants", "Cafes", "Bakeries", "Shawarma shops", "Juice bars", "Catering", "Food trucks", "Sweet shops", "Grocery stores", "Butchers"]],
  ["retail", "Retail", ["Clothing stores", "Electronics stores", "Mobile phone shops", "Furniture stores", "Perfume shops", "Jewellery stores", "Gift shops", "Supermarkets", "Pharmacies", "Opticians"]],
  ["beauty", "Beauty and wellness", ["Beauty salons", "Barbers", "Spas", "Nail salons", "Massage centres", "Cosmetics stores"]],
  ["fitness", "Health and fitness", ["Gyms", "Yoga studios", "Pilates studios", "Martial arts schools", "Boxing gyms", "Swimming pools", "Dance schools", "Personal trainers"]],
  ["health", "Healthcare", ["Medical centres", "Dental clinics", "Physiotherapy clinics", "Laboratories", "Veterinary clinics", "Hospitals"]],
  ["edu", "Education", ["Nurseries", "Schools", "Tutoring centres", "Language schools", "Driving schools", "Training institutes"]],
  ["auto", "Automotive", ["Car repair garages", "Car wash", "Tyre shops", "Car rental", "Car dealers", "Auto parts stores"]],
  ["realestate", "Real estate", ["Real estate agencies", "Property management", "Holiday homes"]],
  ["hospitality", "Hospitality", ["Hotels", "Hotel apartments", "Event venues"]],
  ["prof", "Professional services", ["Accounting firms", "Law firms", "Business setup consultants", "Marketing agencies", "Translation services", "Typing centres", "PRO services"]],
  ["construction", "Construction", ["Building contractors", "Interior design", "Electrical contractors", "Plumbing", "Air conditioning services", "Cleaning services", "Pest control"]],
  ["logistics", "Logistics", ["Freight forwarders", "Courier services", "Moving companies", "Warehouses"]],
  ["tech", "Technology", ["IT services", "Software companies", "Computer repair", "Web design"]],
  ["finance", "Finance", ["Money exchange", "Insurance agencies", "Banks"]],
  ["trading", "Trading", ["General trading", "Building materials", "Textiles trading", "Foodstuff trading"]],
];
export type BenchNode = { id: string; parent_id: string | null; name_en: string; name_ar: string | null };
export const BENCH_TAXONOMY: BenchNode[] = INDUSTRIES.flatMap(([id, name, cats]) => [
  { id: `bench-${id}`, parent_id: null, name_en: name, name_ar: null },
  ...cats.map((c) => ({ id: `bench-${id}-${c.toLowerCase().replace(/[^a-z]+/g, "-")}`, parent_id: `bench-${id}`, name_en: c, name_ar: null })),
]);
const CATEGORY_IDS = BENCH_TAXONOMY.filter((n) => n.parent_id).map((n) => n.id);

const EMIRATE = weighted<[string, number]>([
  [["AE-DU", 140], 0.46],
  [["AE-AZ", 110], 0.22],
  [["AE-SH", 70], 0.15],
  [["AE-AJ", 30], 0.07],
  [["AE-RK", 30], 0.05],
  [["AE-FU", 20], 0.03],
  [["AE-UQ", 10], 0.01],
  [[null as unknown as string, 0], 0.01], // emirate unknown
]);
const PLACE_CDF = new Map<number, number[]>();
const placeCdf = (n: number) => PLACE_CDF.get(n) ?? (PLACE_CDF.set(n, zipfTable(n, 0.9)), PLACE_CDF.get(n)!);
const CATEGORY_CDF = zipfTable(CATEGORY_IDS.length, 1.05);
const STATUS = weighted<string>([["operational", 0.88], ["temporarily_closed", 0.03], ["permanently_closed", 0.06], ["unknown", 0.03]]);
// Share of businesses with each yes/no fact (rough shapes of directory exports; synthetic).
const FLAG_RATE: [Flag, number][] = [["website", 0.55], ["email", 0.35], ["phone", 0.9], ["whatsapp", 0.2], ["instagram", 0.3], ["facebook", 0.25], ["linkedin", 0.1], ["x", 0.07], ["youtube", 0.05], ["tiktok", 0.1], ["pinterest", 0.02], ["snapchat", 0.03], ["telegram", 0.01]];

const SYL = ["ba", "da", "ka", "la", "ma", "na", "ra", "sa", "ta", "za", "fa", "ha", "ja", "qa", "wa", "ya", "bi", "di", "ki", "li", "mi", "ni", "ri", "si", "ti", "zi", "bo", "do", "ko", "lo", "mo", "no", "ro", "so", "to", "zo", "bur", "dar", "kan", "lam", "mar", "nur", "ras", "sal", "tal", "zan"];
const COMMON = ["al", "star", "golden", "royal", "city", "new", "best", "smart", "green", "blue", "first", "prime", "elite", "global", "modern", "grand", "emirates", "gulf", "desert", "pearl"];
const SUFFIX = weighted<string>([["", 0.62], ["LLC", 0.18], ["L.L.C", 0.06], ["FZ-LLC", 0.04], ["FZE", 0.03], ["Trading", 0.04], ["Est.", 0.03]]);
const AR_WORDS = ["مطعم", "مركز", "صالون", "شركة", "مؤسسة", "النور", "الواحة", "الصقر", "النخيل", "الخليج", "الأمل", "الريان", "للتجارة", "العامة", "الذهبي", "السعادة"];

export type BenchBusiness = IndexDoc & { recordKey: string; address: string | null; lat: number | null; lng: number | null; website: string | null; hours: string | null };

/** Business number `i` of the dataset with `seed`: the same inputs always give the same business. */
export function benchBusiness(seed: number, i: number): BenchBusiness {
  // About 2% are a second listing of an earlier business (same name and area, different record).
  const dupRoll = mulberry(seed * 31 + i * 7919)();
  const base = dupRoll < 0.02 && i > 10 ? i - 1 - Math.floor(dupRoll * 50 * 997) % Math.min(i - 1, 5000) : i;
  const r = mulberry(seed * 1_000_003 + base);
  const [emirate, places] = EMIRATE(r());
  const placeNo = emirate && r() > 0.07 ? draw(placeCdf(places), r()) + 1 : null; // 7% without an area
  const nCats = r() < 0.03 ? 0 : r() < 0.7 ? 1 : r() < 0.9 ? 2 : 3;
  const cats = [...new Set(Array.from({ length: nCats }, () => CATEGORY_IDS[draw(CATEGORY_CDF, r())]))];
  const catName = cats.length ? BENCH_TAXONOMY.find((n) => n.id === cats[0])!.name_en.replace(/s$/, "") : "";
  let name: string;
  if (r() < 0.1) {
    name = Array.from({ length: 2 + Math.floor(r() * 2) }, () => AR_WORDS[Math.floor(r() * AR_WORDS.length)]).join(" ");
  } else {
    const word = Array.from({ length: 2 + Math.floor(r() * 2) }, () => SYL[Math.floor(r() * SYL.length)]).join("");
    const parts = [r() < 0.35 ? COMMON[Math.floor(r() * COMMON.length)] : "", word[0].toUpperCase() + word.slice(1), r() < 0.6 ? catName : "", SUFFIX(r())];
    name = parts.filter(Boolean).join(" ");
  }
  let flags = 0;
  for (const [f, p] of FLAG_RATE) if (r() < p) flags |= FLAG_BITS[f];
  const lat = emirate && r() < 0.95 ? +(24 + r() * 2).toFixed(6) : null;
  const slug = normalizeName(name).replace(/[^a-z0-9]+/g, "").slice(0, 20) || `biz${base}`;
  return {
    locationId: `loc_bench_${String(i).padStart(8, "0")}`,
    recordKey: `bench-${seed}-${i}`,
    name,
    emirateCode: emirate,
    placeId: placeNo ? `bench-place-${emirate}-${String(placeNo).padStart(3, "0")}` : null,
    primaryNodeId: cats[0] ?? null,
    nodeIds: cats,
    flags,
    businessStatus: STATUS(r()),
    terms: termsOf(name),
    address: r() < 0.85 ? `Unit ${1 + Math.floor(r() * 400)}, Example Building ${1 + Math.floor(r() * 90)}` : null,
    lat,
    lng: lat === null ? null : +(52 + r() * 4).toFixed(6),
    website: flags & FLAG_BITS.website ? `https://www.${slug}.example` : null,
    hours: r() < 0.6 ? JSON.stringify([{ d: 1, o: "09:00", c: "22:00" }, { d: 5, o: "14:00", c: "23:00" }]) : null,
  };
}

/**
 * Inserts businesses as published records with their search index, in one atomic batch. Repeating
 * the same businesses writes nothing new (deterministic ids + INSERT OR IGNORE), so a retried step
 * is harmless. Writes the same rows and index entries as Publish (local-index.ts) for a new business.
 */
export function bulkInsertStatements(db: Db, docs: BenchBusiness[], batchId: string, at: string): DbStatement[] {
  const locs = JSON.stringify(docs.map((d) => [d.locationId, d.recordKey, d.name, normalizeName(d.name), d.emirateCode, d.placeId, d.address, d.lat, d.lng, d.businessStatus, d.website, d.website ? d.website.replace(/^https:\/\/www\./, "") : null, d.hours]));
  const search = JSON.stringify(docs.map((d) => [d.locationId, d.name, normalizeName(d.name) || d.name.toLowerCase(), d.emirateCode, d.placeId, d.primaryNodeId, d.flags, d.businessStatus, JSON.stringify(d.terms), JSON.stringify(d.nodeIds)]));
  const v = (k: number) => `json_extract(value, '$[${k}]')`;
  return [
    db
      .prepare(
        `INSERT OR IGNORE INTO locations (id, origin_source_id, origin_record_key, name, name_normalized, emirate_code, place_id, address, lat, lng, business_status, website, domain, hours, publish_status, batch_id, rule_version, created_at, updated_at)
         SELECT ${v(0)}, ?, ${v(1)}, ${v(2)}, ${v(3)}, ${v(4)}, ${v(5)}, ${v(6)}, ${v(7)}, ${v(8)}, ${v(9)}, ${v(10)}, ${v(11)}, ${v(12)}, 'published', ?, 1, ?, ? FROM json_each(?)`,
      )
      .bind(BENCH_SOURCE, batchId, at, at, locs),
    db
      .prepare(
        `INSERT OR IGNORE INTO search_local (location_id, name, sort_key, emirate_code, place_id, primary_node_id, flags, business_status, index_hash, terms, nodes, visible, updated_at)
         SELECT ${v(0)}, ${v(1)}, ${v(2)}, ${v(3)}, ${v(4)}, ${v(5)}, ${v(6)}, ${v(7)}, 'bench', ${v(8)}, ${v(9)}, 1, ? FROM json_each(?)`,
      )
      .bind(at, search),
    db.prepare("INSERT OR IGNORE INTO search_local_categories (node_id, sort_key, doc) SELECT c.value, s.sort_key, s.doc FROM json_each(?) d JOIN search_local s ON s.location_id = json_extract(d.value, '$[0]'), json_each(json_extract(d.value, '$[9]')) c").bind(search),
    db.prepare("INSERT OR IGNORE INTO search_local_words (term, sort_key, doc) SELECT t.value, s.sort_key, s.doc FROM json_each(?) d JOIN search_local s ON s.location_id = json_extract(d.value, '$[0]'), json_each(json_extract(d.value, '$[8]')) t").bind(search),
    versionBump(db),
  ];
}
