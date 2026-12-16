// Reviewing match candidates (Phase 3.1, ADR-0009 §2): a person decides; nothing is merged
// automatically, and every decision can be undone.
//   not_related → the pair is closed; nothing changes.
//   branch      → a dated org_relationships row (identity DB): B is a branch of A's organisation.
//   duplicate   → B.duplicate_of = A (local DB): B stays stored but is never searched or published.
// Undo reverses exactly that (relationship gets valid_to; duplicate_of is cleared) and reopens the pair.
// Summaries carry no contact values: only kinds and counts.

import { auditStatement } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import { deterministicId } from "./ids";

export type Decision = "not_related" | "branch" | "duplicate";
export const DECISION_LABEL: Record<Decision, string> = { not_related: "Not related", branch: "Branches of one business", duplicate: "Same business (duplicate)" };
export const KIND_LABEL: Record<string, string> = { possible_duplicate: "Possible duplicate", possible_branch: "Possible branch", conflicting_identity: "Conflicting identity" };

export type Side = { ref: string; id: string; name: string; emirate: string | null; placeId: string | null; status: string; duplicateOf: string | null; source: string; primaryCategory: string | null; contacts: Record<string, number> };
export type Candidate = { id: string; kind: string; confidence: number; signals: string[]; status: string; decision: Decision | null; reason: string | null; decidedBy: string | null; decidedAt: string | null; a: Side | null; b: Side | null };

const j = (v: unknown) => JSON.stringify(v);
type Actor = { email: string; ip?: string | null };
type Fail = { ok: false; status: 400 | 404 | 409; error: string };

export async function listCandidates(identity: Db, local: Db, opts: { status?: "open" | "decided"; kind?: string; limit?: number } = {}): Promise<Candidate[]> {
  const where = [opts.status === "decided" ? "status <> 'open'" : "status = 'open'"];
  const args: unknown[] = [];
  if (opts.kind) {
    where.push("kind = ?");
    args.push(opts.kind);
  }
  const { results } = await identity
    .prepare(`SELECT * FROM match_candidates WHERE ${where.join(" AND ")} ORDER BY confidence DESC, created_at LIMIT ?`)
    .bind(...args, Math.min(opts.limit ?? 100, 500))
    .all<{ id: string; kind: string; confidence: number; signals: string; status: string; decision: Decision | null; reason: string | null; decided_by: string | null; decided_at: string | null; a_ref: string; b_ref: string }>();
  const sides = await describe(identity, local, [...new Set(results.flatMap((r) => [r.a_ref, r.b_ref]))]);
  return results.map((r) => ({
    id: r.id,
    kind: r.kind,
    confidence: r.confidence,
    signals: JSON.parse(r.signals) as string[],
    status: r.status,
    decision: r.decision,
    reason: r.reason,
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
    a: sides.get(r.a_ref) ?? null,
    b: sides.get(r.b_ref) ?? null,
  }));
}

/** Batched: one query per database, not per row. */
async function describe(identity: Db, local: Db, refs: string[]): Promise<Map<string, Side>> {
  const ids = refs.filter((r) => r.startsWith("local:")).map((r) => r.slice(6));
  if (!ids.length) return new Map();
  const { results: locs } = await local
    .prepare(
      `SELECT l.id, l.name, l.emirate_code, l.place_id, l.publish_status, l.duplicate_of, l.origin_source_id,
              (SELECT node_id FROM location_categories c WHERE c.location_id = l.id AND c.is_primary = 1) AS primary_node
       FROM locations l WHERE l.id IN (SELECT value FROM json_each(?))`,
    )
    .bind(j(ids))
    .all<{ id: string; name: string; emirate_code: string | null; place_id: string | null; publish_status: string; duplicate_of: string | null; origin_source_id: string; primary_node: string | null }>();
  const { results: cps } = await identity
    .prepare("SELECT l.owner_ref, c.kind, COUNT(*) AS n FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.owner_ref IN (SELECT value FROM json_each(?)) GROUP BY l.owner_ref, c.kind")
    .bind(j(ids.map((i) => `local:${i}`)))
    .all<{ owner_ref: string; kind: string; n: number }>();
  const contacts = new Map<string, Record<string, number>>();
  for (const c of cps) contacts.set(c.owner_ref, { ...(contacts.get(c.owner_ref) ?? {}), [c.kind]: c.n });
  return new Map(
    locs.map((l) => [
      `local:${l.id}`,
      { ref: `local:${l.id}`, id: l.id, name: l.name, emirate: l.emirate_code, placeId: l.place_id, status: l.publish_status, duplicateOf: l.duplicate_of, source: l.origin_source_id, primaryCategory: l.primary_node, contacts: contacts.get(`local:${l.id}`) ?? {} },
    ]),
  );
}

/** `keep` (duplicate only): the ref of the business to keep; default A, the other becomes its duplicate. */
export async function decideCandidate(deps: { identity: Db; local: Db; core: Db }, id: string, decision: Decision, reason: string, actor: Actor, now = new Date(), keep?: string): Promise<{ ok: true } | Fail> {
  if (!(decision in DECISION_LABEL)) return { ok: false, status: 400, error: "Unknown decision." };
  const why = reason.trim();
  if (why.length < 3 || why.length > 500) return { ok: false, status: 400, error: "Give a reason (3 to 500 characters)." };
  const c = await deps.identity.prepare("SELECT * FROM match_candidates WHERE id = ?").bind(id).first<{ id: string; status: string; a_ref: string; b_ref: string; entity_type: string }>();
  if (!c) return { ok: false, status: 404, error: "This candidate no longer exists." };
  if (c.status !== "open") return { ok: false, status: 409, error: "Someone already decided this pair. Reload to see the decision." };
  const at = now.toISOString();
  const [a, b] = keep && keep === c.b_ref ? [c.b_ref.slice(6), c.a_ref.slice(6)] : [c.a_ref.slice(6), c.b_ref.slice(6)];

  let relationshipId: string | null = null;
  let parentOrg: string | null = null;
  if (decision === "duplicate") {
    // Keep the first one (A) as the business; B becomes its duplicate. Only drafts and published
    // records that aren't already duplicates themselves can take part (no chains of duplicates).
    const r = await deps.local
      .prepare("UPDATE locations SET duplicate_of = ?, version = version + 1, updated_at = ? WHERE id = ? AND duplicate_of IS NULL AND NOT EXISTS (SELECT 1 FROM locations WHERE id = ? AND duplicate_of IS NOT NULL)")
      .bind(a, at, b, a)
      .run();
    if (!(r.meta?.changes ?? 0)) return { ok: false, status: 409, error: "One of these records is already marked as a duplicate. Undo that decision first." };
  }
  if (decision === "branch") {
    const org = await deps.local.prepare("SELECT organization_id FROM locations WHERE id = ?").bind(a).first<{ organization_id: string | null }>();
    if (!org?.organization_id) return { ok: false, status: 409, error: "The first record has no organisation yet. Run Normalise again." };
    parentOrg = org.organization_id;
    relationshipId = await deterministicId("rel", "branch", c.id, at);
  }
  const stmts = [
    deps.identity
      .prepare("UPDATE match_candidates SET status = ?, decision = ?, relationship_id = ?, decided_by = ?, decided_at = ?, reason = ? WHERE id = ? AND status = 'open'")
      .bind(decision === "not_related" ? "rejected" : "accepted", decision, relationshipId, actor.email, at, why, id),
  ];
  if (relationshipId && parentOrg) {
    stmts.push(
      deps.identity
        .prepare("INSERT INTO org_relationships (id, parent_id, child_ref, kind, valid_from, evidence, decided_by, created_at) VALUES (?, ?, ?, 'branch_of', ?, ?, ?, ?)")
        .bind(relationshipId, parentOrg, c.b_ref, at, j({ candidate: c.id }), actor.email, at),
    );
  }
  const res = await deps.identity.batch(stmts);
  if (!(res[0].meta?.changes ?? 0)) {
    // Lost a race with another reviewer: put the duplicate mark back.
    if (decision === "duplicate") await deps.local.prepare("UPDATE locations SET duplicate_of = NULL WHERE id = ? AND duplicate_of = ?").bind(b, a).run();
    return { ok: false, status: 409, error: "Someone already decided this pair. Reload to see the decision." };
  }
  await auditStatement(deps.core, { actor: actor.email, action: "identity.match_decided", targetType: "match_candidate", targetId: id, ip: actor.ip, detail: { decision, a: c.a_ref, b: c.b_ref } }, at).run();
  return { ok: true };
}

export async function undoDecision(deps: { identity: Db; local: Db; core: Db }, id: string, reason: string, actor: Actor, now = new Date()): Promise<{ ok: true } | Fail> {
  const why = reason.trim();
  if (why.length < 3 || why.length > 500) return { ok: false, status: 400, error: "Give a reason (3 to 500 characters)." };
  const c = await deps.identity.prepare("SELECT * FROM match_candidates WHERE id = ?").bind(id).first<{ status: string; decision: Decision | null; relationship_id: string | null; a_ref: string; b_ref: string }>();
  if (!c) return { ok: false, status: 404, error: "This candidate no longer exists." };
  if (c.status === "open") return { ok: false, status: 409, error: "There's no decision to undo." };
  const at = now.toISOString();
  if (c.decision === "duplicate")
    await deps.local
      .prepare("UPDATE locations SET duplicate_of = NULL, version = version + 1, updated_at = ? WHERE (id = ? AND duplicate_of = ?) OR (id = ? AND duplicate_of = ?)")
      .bind(at, c.b_ref.slice(6), c.a_ref.slice(6), c.a_ref.slice(6), c.b_ref.slice(6))
      .run();
  const stmts = [deps.identity.prepare("UPDATE match_candidates SET status = 'open', decision = NULL, relationship_id = NULL, decided_by = NULL, decided_at = NULL, reason = NULL WHERE id = ? AND status <> 'open'").bind(id)];
  if (c.relationship_id) stmts.push(deps.identity.prepare("UPDATE org_relationships SET valid_to = ? WHERE id = ? AND valid_to IS NULL").bind(at, c.relationship_id));
  await deps.identity.batch(stmts);
  await auditStatement(deps.core, { actor: actor.email, action: "identity.match_undone", targetType: "match_candidate", targetId: id, ip: actor.ip, detail: { decision: c.decision, reason: why } }, at).run();
  return { ok: true };
}

// ── Groups (storage plan C, C-51): businesses sharing a name, website domain or contact point ──────

export type GroupDecision = "not_related" | "branch";
export const GROUP_DECISION_LABEL: Record<GroupDecision, string> = { branch: "Branches of one business", not_related: "Not related" };
export const GROUP_SIGNAL_LABEL: Record<string, string> = { same_name: "Same name", shared_domain: "Same website domain", shared_phone: "Same phone", shared_email: "Same email", shared_whatsapp: "Same WhatsApp number" };
export type GroupMember = Side & { relationshipId: string | null; addedAt: string };
export type Group = { id: string; signal: string; members: number; status: string; decision: GroupDecision | null; headRef: string | null; reason: string | null; decidedBy: string | null; decidedAt: string | null; shown: GroupMember[]; pendingSinceDecision: number };
/** Members shown per group on the review page (the count is always exact). */
export const GROUP_MEMBERS_SHOWN = 50;

export async function listGroups(identity: Db, local: Db, opts: { status?: "open" | "decided"; limit?: number } = {}): Promise<Group[]> {
  const { results } = await identity
    .prepare(`SELECT * FROM match_groups WHERE status = ? AND members >= 2 ORDER BY members DESC, created_at LIMIT ?`)
    .bind(opts.status === "decided" ? "decided" : "open", Math.min(opts.limit ?? 50, 200))
    .all<{ id: string; signal: string; members: number; status: string; decision: GroupDecision | null; head_ref: string | null; reason: string | null; decided_by: string | null; decided_at: string | null }>();
  if (!results.length) return [];
  const { results: mem } = await identity
    .prepare(
      `SELECT group_id, ref, added_at, relationship_id FROM (
         SELECT m.*, ROW_NUMBER() OVER (PARTITION BY m.group_id ORDER BY m.added_at, m.ref) AS k FROM match_group_members m WHERE m.group_id IN (SELECT value FROM json_each(?))
       ) WHERE k <= ?`,
    )
    .bind(j(results.map((r) => r.id)), GROUP_MEMBERS_SHOWN)
    .all<{ group_id: string; ref: string; added_at: string; relationship_id: string | null }>();
  const sides = await describe(identity, local, [...new Set(mem.map((m) => m.ref))]);
  return results.map((g) => {
    const shown = mem.filter((m) => m.group_id === g.id).flatMap((m) => {
      const side = sides.get(m.ref);
      return side ? [{ ...side, relationshipId: m.relationship_id, addedAt: m.added_at }] : [];
    });
    return {
      id: g.id,
      signal: g.signal,
      members: g.members,
      status: g.status,
      decision: g.decision,
      headRef: g.head_ref,
      reason: g.reason,
      decidedBy: g.decided_by,
      decidedAt: g.decided_at,
      shown,
      pendingSinceDecision: g.decided_at ? shown.filter((m) => m.addedAt > g.decided_at! && m.ref !== g.head_ref && !(g.decision === "branch" && m.relationshipId)).length : 0,
    };
  });
}

/**
 * Decides a whole group. "branch": every member without one gets a dated branch_of relationship to
 * the head member's organisation (the head is chosen by the reviewer, default the earliest member);
 * members added after an earlier decision are covered too. "not_related": closes the group; nothing
 * changes. Atomic in the identity database; nothing is merged.
 */
export async function decideGroup(deps: { identity: Db; local: Db; core: Db }, id: string, decision: GroupDecision, reason: string, actor: Actor, head?: string, now = new Date()): Promise<{ ok: true } | Fail> {
  if (!(decision in GROUP_DECISION_LABEL)) return { ok: false, status: 400, error: "Unknown decision." };
  const why = reason.trim();
  if (why.length < 3 || why.length > 500) return { ok: false, status: 400, error: "Give a reason (3 to 500 characters)." };
  const g = await deps.identity.prepare("SELECT * FROM match_groups WHERE id = ?").bind(id).first<{ id: string; status: string; updated_at: string; head_ref: string | null; decision: string | null }>();
  if (!g) return { ok: false, status: 404, error: "This group no longer exists." };
  if (g.status !== "open") return { ok: false, status: 409, error: "Someone already decided this group. Reload to see the decision." };
  const at = now.toISOString();
  let headRef: string | null = null;
  let parentOrg: string | null = null;
  if (decision === "branch") {
    headRef = head ?? g.head_ref ?? (await deps.identity.prepare("SELECT ref FROM match_group_members WHERE group_id = ? ORDER BY added_at, ref LIMIT 1").bind(id).first<{ ref: string }>())?.ref ?? null;
    if (!headRef || !(await deps.identity.prepare("SELECT 1 AS ok FROM match_group_members WHERE group_id = ? AND ref = ?").bind(id, headRef).first())) return { ok: false, status: 400, error: "Choose a member of this group as the main business." };
    const org = await deps.local.prepare("SELECT organization_id FROM locations WHERE id = ?").bind(headRef.slice(6)).first<{ organization_id: string | null }>();
    if (!org?.organization_id) return { ok: false, status: 409, error: "The main business has no organisation yet. Run Normalise again." };
    parentOrg = org.organization_id;
  }
  // Every later statement only acts if this one decided the group (it fails as a whole otherwise).
  const decided = "EXISTS (SELECT 1 FROM match_groups WHERE id = ?1 AND status = 'decided' AND decided_at = ?2 AND decided_by = ?3)";
  const stmts = [
    deps.identity
      .prepare("UPDATE match_groups SET status = 'decided', decision = ?, head_ref = ?, decided_by = ?, decided_at = ?, reason = ?, updated_at = ? WHERE id = ? AND status = 'open' AND updated_at = ?")
      .bind(decision, headRef, actor.email, at, why, at, id, g.updated_at),
  ];
  if (decision === "branch" && parentOrg && headRef) {
    // One relationship per member that has none from this group yet; ids derived from group, member and time.
    stmts.push(
      deps.identity
        .prepare(
          `INSERT INTO org_relationships (id, parent_id, child_ref, kind, valid_from, evidence, decided_by, created_at)
           SELECT 'rel_' || substr(hex(randomblob(12)), 1, 24), ?4, m.ref, 'branch_of', ?2, json_object('group', ?1), ?3, ?2
           FROM match_group_members m WHERE m.group_id = ?1 AND m.ref <> ?5 AND m.relationship_id IS NULL AND ${decided}`,
        )
        .bind(id, at, actor.email, parentOrg, headRef),
      deps.identity
        .prepare(
          `UPDATE match_group_members SET relationship_id = (SELECT r.id FROM org_relationships r WHERE r.child_ref = match_group_members.ref AND r.created_at = ?2 AND json_extract(r.evidence, '$.group') = ?1 AND r.valid_to IS NULL)
           WHERE group_id = ?1 AND ref <> ?4 AND relationship_id IS NULL AND ${decided}`,
        )
        .bind(id, at, actor.email, headRef),
    );
  }
  const res = await deps.identity.batch(stmts);
  if (!(res[0].meta?.changes ?? 0)) return { ok: false, status: 409, error: "Someone already decided this group, or members changed. Reload and try again." };
  await auditStatement(deps.core, { actor: actor.email, action: "identity.group_decided", targetType: "match_group", targetId: id, ip: actor.ip, detail: { decision, head: headRef } }, at).run();
  return { ok: true };
}

/** Undoes a group decision: its branch relationships get valid_to, and the group is open again. */
export async function undoGroup(deps: { identity: Db; local: Db; core: Db }, id: string, reason: string, actor: Actor, now = new Date()): Promise<{ ok: true } | Fail> {
  const why = reason.trim();
  if (why.length < 3 || why.length > 500) return { ok: false, status: 400, error: "Give a reason (3 to 500 characters)." };
  const g = await deps.identity.prepare("SELECT status, decision FROM match_groups WHERE id = ?").bind(id).first<{ status: string; decision: GroupDecision | null }>();
  if (!g) return { ok: false, status: 404, error: "This group no longer exists." };
  if (!g.decision) return { ok: false, status: 409, error: "There's no decision to undo." };
  const at = now.toISOString();
  await deps.identity.batch([
    deps.identity.prepare("UPDATE org_relationships SET valid_to = ? WHERE id IN (SELECT relationship_id FROM match_group_members WHERE group_id = ? AND relationship_id IS NOT NULL) AND valid_to IS NULL").bind(at, id),
    deps.identity.prepare("UPDATE match_group_members SET relationship_id = NULL WHERE group_id = ?").bind(id),
    deps.identity.prepare("UPDATE match_groups SET status = 'open', decision = NULL, head_ref = NULL, decided_by = NULL, decided_at = NULL, reason = NULL, updated_at = ? WHERE id = ?").bind(at, id),
  ]);
  await auditStatement(deps.core, { actor: actor.email, action: "identity.group_undone", targetType: "match_group", targetId: id, ip: actor.ip, detail: { decision: g.decision, reason: why } }, at).run();
  return { ok: true };
}

/** Marks two members of a group as the same business (a reviewed pair, decided at once). */
export async function markGroupDuplicate(deps: { identity: Db; local: Db; core: Db }, groupId: string, keepRef: string, duplicateRef: string, reason: string, actor: Actor, now = new Date()): Promise<{ ok: true } | Fail> {
  if (keepRef === duplicateRef) return { ok: false, status: 400, error: "Choose two different businesses." };
  const { results } = await deps.identity.prepare("SELECT ref FROM match_group_members WHERE group_id = ? AND ref IN (?, ?)").bind(groupId, keepRef, duplicateRef).all<{ ref: string }>();
  if (results.length !== 2) return { ok: false, status: 400, error: "Both businesses must be members of this group." };
  const [a, b] = keepRef < duplicateRef ? [keepRef, duplicateRef] : [duplicateRef, keepRef];
  const id = await deterministicId("mc", "possible_duplicate", a, b);
  await deps.identity
    .prepare("INSERT INTO match_candidates (id, kind, entity_type, a_ref, b_ref, signals, confidence, created_at) VALUES (?, 'possible_duplicate', 'location', ?, ?, ?, 0.5, ?) ON CONFLICT DO NOTHING")
    .bind(id, a, b, j(["reviewer_from_group"]), now.toISOString())
    .run();
  return decideCandidate(deps, id, "duplicate", reason, actor, now, keepRef);
}

/** Plain-language signal labels (signals never contain the shared value itself). */
export function signalLabel(s: string): string {
  const [k, v] = s.split(":");
  const fixed: Record<string, string> = {
    shared_phone: "Same phone",
    shared_email: "Same email",
    shared_whatsapp: "Same WhatsApp number",
    shared_domain: "Same website domain",
    same_name: "Same name",
    same_place: "Same area or within 150 m",
    different_name: "Names differ",
  };
  if (fixed[k]) return fixed[k];
  if (k === "name_similarity") return `Names ${Math.round(Number(v) * 100)}% alike`;
  if (k === "distance_m") return Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(1)} km apart` : `${v} m apart`;
  if (k.startsWith("same_")) return `Same ${k.slice(5).replace(/_/g, " ")}`;
  return k.replace(/_/g, " ");
}
