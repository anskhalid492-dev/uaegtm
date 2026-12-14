// Dataset checks and the review queue (Phase 3.0).
//
// "Run checks" reads a data source's staged records and its import analysis and writes review items
// for everything a person must decide before the data can move on: places and category terms we
// can't map, damaged and invalid values, possible duplicates and branches, and columns that are
// (possibly) personal or whose licence is uncertain. Items never hold personal values: only area and
// category texts, business names (for orientation), column names and counts.

import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import type { Product } from "@/lib/data-sources/model";
import type { JobMapping } from "@/lib/imports/mapping";
import { analysableFiles, parseAnalysis } from "@/lib/imports/workflow";
import { listFileRows } from "@/lib/imports/uploads";
import type { Profile } from "@/lib/imports/runs";
import { storedClasses, suggestClass, type FieldClass } from "@/lib/reference/classify";
import { aliasStatement, buildGeoIndex, matchPlace } from "@/lib/reference/geography";
import { normalizeName, normalizeTerm } from "@/lib/reference/normalize";
import { buildCategoryIndex, mappingStatement } from "@/lib/reference/taxonomy";

export const REVIEW_KINDS = ["unknown_geography", "unmapped_category", "damaged_value", "invalid_format", "duplicate_candidate", "branch_candidate", "restricted_field", "personal_field"] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];
export const KIND_LABEL: Record<ReviewKind, string> = {
  unknown_geography: "Unknown place",
  unmapped_category: "Unmapped category",
  damaged_value: "Damaged values",
  invalid_format: "Invalid format",
  duplicate_candidate: "Possible duplicate",
  branch_candidate: "Possible branches",
  restricted_field: "Licence uncertain or restricted",
  personal_field: "Possibly personal data",
};

type Item = { recordKey: string; recordLabel: string | null; kind: ReviewKind; field: string; value: string | null; detail: Record<string, unknown> | null };

export type CheckSummary = {
  jobId: string | null;
  records: number;
  geography: { matched: number; review: number };
  category: { matched: number; review: number };
  emirates: Array<{ code: string | null; n: number }>;
  areas: Array<{ value: string; place: string | null; n: number }>;
  items: Partial<Record<ReviewKind, number>>;
  datasetItems: number;
};

type Actor = { email: string; ip?: string | null };
type Fail = { ok: false; status: number; error: string };

const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
const asText = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const asList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);

/** Latest completed import of a source, with its mapping and analysis. */
async function latestJob(core: Db, sourceId: string) {
  const job = await core
    .prepare("SELECT id, mapping, profile FROM import_jobs WHERE source_id = ? AND status = 'completed' ORDER BY created_at DESC LIMIT 1")
    .bind(sourceId)
    .first<{ id: string; mapping: string | null; profile: string | null }>();
  if (!job) return null;
  const files = analysableFiles(await listFileRows(core, job.id));
  const analyses = files.map((f) => ({ file: f, analysis: parseAnalysis(f) }));
  return { id: job.id, mapping: job.mapping ? (JSON.parse(job.mapping) as JobMapping) : null, profile: job.profile ? (JSON.parse(job.profile) as Profile) : null, analyses };
}

/** Column header → mapped catalogue field (or null when kept as extra / ignored). */
function targets(mapping: JobMapping | null): Map<string, string | null> {
  const m = new Map<string, string | null>();
  for (const f of Object.values(mapping?.files ?? {})) for (const c of f.columns) m.set(c.header, c.action === "map" ? c.target : null);
  return m;
}

export async function runChecks(core: Db, intake: Db, sourceId: string, actor: Actor): Promise<{ ok: true; summary: CheckSummary } | Fail> {
  const source = await core.prepare("SELECT id, product, usage_permission FROM data_sources WHERE id = ?").bind(sourceId).first<{ id: string; product: Product; usage_permission: string }>();
  if (!source) return { ok: false, status: 404, error: "Data source not found." };
  const job = await latestJob(core, sourceId);
  const items: Item[] = [];
  const summary: CheckSummary = { jobId: job?.id ?? null, records: 0, geography: { matched: 0, review: 0 }, category: { matched: 0, review: 0 }, emirates: [], areas: [], items: {}, datasetItems: 0 };

  // ── Dataset level: column classes, damaged values, invalid formats ──
  if (job) {
    const tg = targets(job.mapping);
    const stored = await storedClasses(core, sourceId);
    // Columns whose only issue is that the whole source isn't approved yet are reported together, once.
    const pendingOnly: string[] = [];
    for (const { analysis } of job.analyses) {
      for (const c of analysis?.columns ?? []) {
        if (c.filled === 0) continue;
        const cls: FieldClass = stored.get(c.header) ?? suggestClass(c.header, tg.get(c.header) ?? null, source.usage_permission);
        if (cls.privacy !== "none") items.push({ recordKey: "", recordLabel: null, kind: "personal_field", field: c.header, value: null, detail: { privacy: cls.privacy, filled: c.filled, confirmed: cls.confirmed } });
        if (cls.licence !== "permitted") {
          if (!cls.confirmed && cls.note === "Source usage permission not approved yet") pendingOnly.push(c.header);
          else items.push({ recordKey: "", recordLabel: null, kind: "restricted_field", field: c.header, value: null, detail: { licence: cls.licence, note: cls.note, filled: c.filled, confirmed: cls.confirmed } });
        }
        if (c.scientific > 0) items.push({ recordKey: "", recordLabel: null, kind: "damaged_value", field: c.header, value: null, detail: { count: c.scientific, problem: "Number saved in scientific notation by Excel; digits are lost and can't be recovered from this file" } });
      }
    }
    if (pendingOnly.length)
      items.push({ recordKey: "", recordLabel: null, kind: "restricted_field", field: "(source usage permission)", value: null, detail: { licence: "uncertain", note: "The source's usage permission isn't approved, so no column may be used yet", columns: pendingOnly } });
    for (const f of job.profile?.fields ?? []) {
      for (const [problem, n] of Object.entries(f.problems)) {
        if (problem === "scientific_notation") continue; // reported per column above
        items.push({ recordKey: "", recordLabel: null, kind: "invalid_format", field: `${f.label}: ${problem}`, value: null, detail: { field: f.label, problem, count: n } });
      }
    }
  }

  // ── Record level (local businesses): place, category, duplicates, branches ──
  if (source.product === "local") {
    const [geo, cats] = await Promise.all([buildGeoIndex(core), buildCategoryIndex(core)]);
    const termCounts = new Map<string, { term: string; n: number }>();
    const groups = new Map<string, { signal: string; records: Array<{ key: string; label: string }> }>();
    const emirates = new Map<string | null, number>();
    const areas = new Map<string, { place: string | null; n: number }>();
    const group = (signal: string, value: string, key: string, label: string) => {
      const g = groups.get(`${signal}\u0000${value}`) ?? { signal, records: [] };
      g.records.push({ key, label });
      groups.set(`${signal}\u0000${value}`, g);
    };

    for (let after = 0; ; ) {
      const { results } = await intake
        .prepare("SELECT id, record_key, fields FROM staged_records WHERE source_id = ? AND id > ? ORDER BY id LIMIT 500")
        .bind(sourceId, after)
        .all<{ id: number; record_key: string; fields: string }>();
      if (!results.length) break;
      after = results[results.length - 1].id;
      for (const r of results) {
        summary.records++;
        const f = JSON.parse(r.fields) as Record<string, unknown>;
        const label = asText(f["business.name"]) ?? "(no name)";
        const emirate = asText(f["business.emirate"]);
        emirates.set(emirate, (emirates.get(emirate) ?? 0) + 1);

        // Place
        const area = asText(f["business.area"]);
        if (!emirate) items.push({ recordKey: r.record_key, recordLabel: label, kind: "unknown_geography", field: "business.emirate", value: null, detail: { reason: "Emirate missing or not recognised" } });
        if (!area) {
          summary.geography.review++;
          items.push({ recordKey: r.record_key, recordLabel: label, kind: "unknown_geography", field: "business.area", value: null, detail: { reason: "No area in the source" } });
        } else {
          const m = matchPlace(geo, area, emirate);
          const a = areas.get(area) ?? { place: m.status === "matched" ? m.place.name : null, n: 0 };
          a.n++;
          areas.set(area, a);
          if (m.status === "matched") summary.geography.matched++;
          else {
            summary.geography.review++;
            items.push({ recordKey: r.record_key, recordLabel: label, kind: "unknown_geography", field: "business.area", value: area, detail: m.status === "ambiguous" ? { reason: "Matches more than one place", candidates: m.candidates.map((c) => c.name) } : { reason: "No place with this name or alias", suggestions: m.suggestions.map((x) => ({ id: x.place.placeId, name: x.place.name, score: x.score })) } });
          }
        }

        // Category
        const terms = [...new Set([asText(f["business.category"]), asText(f["business.secondary_category"]), ...asList(f["business.categories"])].filter((t): t is string => !!t))];
        let mapped = false;
        for (const t of terms) {
          const hit = cats.get(normalizeTerm(t));
          if (hit?.action === "map") mapped = true;
          if (!hit) {
            const k = normalizeTerm(t);
            const c = termCounts.get(k) ?? { term: t, n: 0 };
            c.n++;
            termCounts.set(k, c);
          }
        }
        if (mapped) summary.category.matched++;
        else {
          summary.category.review++;
          items.push({ recordKey: r.record_key, recordLabel: label, kind: "unmapped_category", field: "business.category", value: terms[0] ?? null, detail: { terms } });
        }

        // Duplicate / branch signals (signals, never proof: a person decides)
        const domain = asText(f["business.domain"]);
        const phone = asText(f["business.phone"]);
        if (domain) group("shared website domain", domain.toLowerCase(), r.record_key, label);
        if (phone) group("shared phone number", phone, r.record_key, label);
        group("same name in the same area", `${normalizeName(label)}|${area ? normalizeName(area) : ""}|${emirate ?? ""}`, r.record_key, label);
      }
    }

    // One dataset item per term (the term is part of the item's identity).
    for (const [k, c] of termCounts) items.push({ recordKey: "", recordLabel: null, kind: "unmapped_category", field: `term:${k}`, value: c.term, detail: { records: c.n } });
    for (const [, g] of groups) {
      if (g.records.length < 2) continue;
      const kind: ReviewKind = g.signal === "same name in the same area" ? "duplicate_candidate" : "branch_candidate";
      // The shared value (e.g. a phone number) is never stored or hashed: the group is identified by its members.
      items.push({ recordKey: `group:${await sha(`${g.signal}|${g.records.map((x) => x.key).sort().join("|")}`)}`, recordLabel: g.records.map((x) => x.label).join(" · ").slice(0, 300), kind, field: g.signal, value: null, detail: { signal: g.signal, records: g.records } });
    }
    summary.emirates = [...emirates].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n);
    summary.areas = [...areas].map(([value, a]) => ({ value, place: a.place, n: a.n })).sort((a, b) => b.n - a.n);
  } else {
    summary.records = (await intake.prepare("SELECT COUNT(*) AS n FROM staged_records WHERE source_id = ?").bind(sourceId).first<{ n: number }>())?.n ?? 0;
  }

  // ── Write: upsert current items, close items that no longer apply ──
  const at = nowIso();
  const stmts: DbStatement[] = items.map((it) =>
    core
      .prepare(
        `INSERT INTO review_items (id, source_id, product, record_key, record_label, kind, field, value, detail, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (source_id, kind, record_key, field) DO UPDATE SET record_label = excluded.record_label, value = excluded.value, detail = excluded.detail, updated_at = excluded.updated_at,
           status = CASE WHEN review_items.status = 'resolved' AND review_items.resolution = 'No longer applies' THEN 'open' ELSE review_items.status END,
           resolution = CASE WHEN review_items.status = 'resolved' AND review_items.resolution = 'No longer applies' THEN NULL ELSE review_items.resolution END,
           resolved_by = CASE WHEN review_items.status = 'resolved' AND review_items.resolution = 'No longer applies' THEN NULL ELSE review_items.resolved_by END,
           resolved_at = CASE WHEN review_items.status = 'resolved' AND review_items.resolution = 'No longer applies' THEN NULL ELSE review_items.resolved_at END`,
      )
      .bind(newId(), sourceId, source.product, it.recordKey, it.recordLabel, it.kind, it.field, it.value, it.detail ? JSON.stringify(it.detail) : null, at, at),
  );
  for (let i = 0; i < stmts.length; i += 50) await core.batch(stmts.slice(i, i + 50));
  const current = new Set(items.map((it) => `${it.kind}\u0000${it.recordKey}\u0000${it.field}`));
  const { results: open } = await core.prepare("SELECT id, kind, record_key, field FROM review_items WHERE source_id = ? AND status = 'open'").bind(sourceId).all<{ id: string; kind: string; record_key: string; field: string }>();
  const stale = open.filter((o) => !current.has(`${o.kind}\u0000${o.record_key}\u0000${o.field}`));
  for (let i = 0; i < stale.length; i += 50)
    await core.batch(stale.slice(i, i + 50).map((o) => core.prepare("UPDATE review_items SET status = 'resolved', resolution = 'No longer applies', resolved_by = 'system', resolved_at = ?, updated_at = ? WHERE id = ? AND status = 'open'").bind(at, at, o.id)));

  for (const it of items) summary.items[it.kind] = (summary.items[it.kind] ?? 0) + 1;
  summary.datasetItems = items.filter((it) => it.recordKey === "").length;
  await core.batch([
    core
      .prepare("INSERT INTO dataset_checks (source_id, job_id, checked_at, checked_by, summary) VALUES (?, ?, ?, ?, ?) ON CONFLICT (source_id) DO UPDATE SET job_id = excluded.job_id, checked_at = excluded.checked_at, checked_by = excluded.checked_by, summary = excluded.summary")
      .bind(sourceId, job?.id ?? null, at, actor.email, JSON.stringify(summary)),
    auditStatement(core, { actor: actor.email, action: "datamgmt.checks_run", targetType: "data_source", targetId: sourceId, ip: actor.ip, detail: { records: summary.records, items: summary.items } }, at),
  ]);
  return { ok: true, summary };
}

// ---------- reading the queue ----------

export type ReviewItem = { id: string; sourceId: string; sourceName: string; recordKey: string; recordLabel: string | null; kind: ReviewKind; field: string; value: string | null; detail: Record<string, unknown> | null; status: "open" | "resolved" | "dismissed"; resolution: string | null; resolvedBy: string | null; resolvedAt: string | null; updatedAt: string };

export async function listReview(core: Db, filter: { status?: string; kind?: string; sourceId?: string } = {}, limit = 500): Promise<ReviewItem[]> {
  const { results } = await core
    .prepare(
      `SELECT r.*, s.name AS source_name FROM review_items r JOIN data_sources s ON s.id = r.source_id
        WHERE (? IS NULL OR r.status = ?) AND (? IS NULL OR r.kind = ?) AND (? IS NULL OR r.source_id = ?)
        ORDER BY r.status = 'open' DESC, r.kind, r.value, r.record_label LIMIT ?`,
    )
    .bind(filter.status ?? null, filter.status ?? null, filter.kind ?? null, filter.kind ?? null, filter.sourceId ?? null, filter.sourceId ?? null, limit)
    .all<{ id: string; source_id: string; source_name: string; record_key: string; record_label: string | null; kind: ReviewKind; field: string; value: string | null; detail: string | null; status: ReviewItem["status"]; resolution: string | null; resolved_by: string | null; resolved_at: string | null; updated_at: string }>();
  return results.map((r) => ({ id: r.id, sourceId: r.source_id, sourceName: r.source_name, recordKey: r.record_key, recordLabel: r.record_label, kind: r.kind, field: r.field, value: r.value, detail: r.detail ? JSON.parse(r.detail) : null, status: r.status, resolution: r.resolution, resolvedBy: r.resolved_by, resolvedAt: r.resolved_at, updatedAt: r.updated_at }));
}

export async function reviewCounts(core: Db): Promise<Array<{ sourceId: string; kind: ReviewKind; open: number }>> {
  const { results } = await core.prepare("SELECT source_id, kind, COUNT(*) AS n FROM review_items WHERE status = 'open' GROUP BY source_id, kind").all<{ source_id: string; kind: ReviewKind; n: number }>();
  return results.map((r) => ({ sourceId: r.source_id, kind: r.kind, open: r.n }));
}

// ---------- resolving ----------

export type ResolveInput =
  | { action: "map_place"; id: string; placeId: string }
  | { action: "map_category"; id: string; nodeId: string | null }
  | { action: "close"; id: string; status: "resolved" | "dismissed"; note: string };

/**
 * Resolves an item. Mapping a place or category fixes the cause (adds an alias / a mapping) and closes
 * every open item with the same value at once; the next "Run checks" confirms it.
 */
export async function resolveItem(core: Db, input: ResolveInput, actor: Actor): Promise<{ ok: true; closed: number } | Fail> {
  const item = await core.prepare("SELECT * FROM review_items WHERE id = ?").bind(input.id).first<{ id: string; source_id: string; kind: ReviewKind; value: string | null; status: string }>();
  if (!item) return { ok: false, status: 404, error: "Review item not found." };
  if (item.status !== "open") return { ok: false, status: 409, error: "This item is already closed." };
  const at = nowIso();
  if (input.action === "map_place") {
    if (item.kind !== "unknown_geography" || !item.value) return { ok: false, status: 400, error: "Only an unknown place value can be mapped to a place." };
    const place = await core.prepare("SELECT id, name_en FROM geo_places WHERE id = ? AND status = 'active'").bind(input.placeId).first<{ id: string; name_en: string }>();
    if (!place) return { ok: false, status: 400, error: "Choose an active place." };
    const res = await core.batch([
      aliasStatement(core, place.id, item.value, "review", actor.email, at),
      core.prepare("UPDATE review_items SET status = 'resolved', resolution = ?, resolved_by = ?, resolved_at = ?, updated_at = ? WHERE kind = 'unknown_geography' AND value = ? AND status = 'open'").bind(`Mapped to ${place.name_en}`, actor.email, at, at, item.value),
      auditStatement(core, { actor: actor.email, action: "datamgmt.review_resolved", targetType: "review_item", targetId: item.id, ip: actor.ip, detail: { action: "map_place", placeId: place.id, value: item.value } }, at),
    ]);
    return { ok: true, closed: res[1].meta.changes ?? 0 };
  }
  if (input.action === "map_category") {
    if (item.kind !== "unmapped_category" || !item.value) return { ok: false, status: 400, error: "Only an unmapped category term can be mapped." };
    if (input.nodeId) {
      const n = await core.prepare("SELECT status FROM taxonomy_nodes WHERE id = ?").bind(input.nodeId).first<{ status: string }>();
      if (!n || n.status !== "active") return { ok: false, status: 400, error: "Choose an active category." };
    }
    const res = await core.batch([
      mappingStatement(core, item.value, input.nodeId, actor.email, at),
      core
        .prepare("UPDATE review_items SET status = 'resolved', resolution = ?, resolved_by = ?, resolved_at = ?, updated_at = ? WHERE kind = 'unmapped_category' AND record_key = '' AND value = ? AND status = 'open'")
        .bind(input.nodeId ? "Term mapped to a category" : "Term ignored", actor.email, at, at, item.value),
      auditStatement(core, { actor: actor.email, action: "datamgmt.review_resolved", targetType: "review_item", targetId: item.id, ip: actor.ip, detail: { action: "map_category", nodeId: input.nodeId, term: item.value } }, at),
    ]);
    return { ok: true, closed: res[1].meta.changes ?? 0 };
  }
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 500) : "";
  if (note.length < 3) return { ok: false, status: 400, error: "Add a short note (3 characters or more)." };
  if (input.status !== "resolved" && input.status !== "dismissed") return { ok: false, status: 400, error: "Unknown status." };
  await core.batch([
    core.prepare("UPDATE review_items SET status = ?, resolution = ?, resolved_by = ?, resolved_at = ?, updated_at = ? WHERE id = ? AND status = 'open'").bind(input.status, note, actor.email, at, at, item.id),
    auditStatement(core, { actor: actor.email, action: "datamgmt.review_resolved", targetType: "review_item", targetId: item.id, ip: actor.ip, detail: { action: input.status } }, at),
  ]);
  return { ok: true, closed: 1 };
}
