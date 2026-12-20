// Per-record workspace status for a page of results (C-71): which of the member's visible lists hold
// each record, and which contact fields this workspace has already unlocked. States only, never
// values: a field marked unlocked is still read through the reveal endpoints, which re-check
// suppression and permissions.
//
// Cost: at most four queries for up to 100 records, none per row. Each lookup puts the JSON list
// first (CROSS JOIN), so SQLite probes indexes per record instead of walking the workspace's rows
// (same lesson as credits/unlocks.ts). Records that aren't available (unpublished, removed,
// suppressed) get no status at all (CLAUDE.md: unlocks are never shown for unavailable records).
import type { Db } from "@/lib/db/types";
import { kindOfRef, type Exists } from "@/lib/lists/service";
import { fail, type Actor, type Fail } from "@/lib/workspaces/model";
import { authorize } from "@/lib/workspaces/service";

export const MAX_STATUS_REFS = 100;
export type FieldState = "unlocked" | "locked" | "none";
export type RecordStatus = {
  available: boolean;
  lists: { id: string; name: string; saved: boolean }[];
  /** People and companies only; null when unlock state can't be read here (no identity database). */
  contact: { email: FieldState; phone: FieldState } | null;
};

// Same mapping as the reveal flow (src/lib/b2b/reveals.ts): which contact point shows as which field.
const ROLES: Record<"contact" | "company", Record<"email" | "phone", string[]>> = {
  contact: { email: ["work_email", "personal"], phone: ["direct_phone"] },
  company: { email: ["generic_email"], phone: ["switchboard"] },
};
const j = (v: unknown) => JSON.stringify(v);

export async function recordStatus(
  deps: { core: Db; identity: Db | undefined; exists: Exists },
  actor: Actor,
  workspaceId: string,
  rawRefs: unknown,
): Promise<{ ok: true; status: Record<string, RecordStatus> } | Fail> {
  const a = await authorize(deps.core, actor, workspaceId, "workspace.view");
  if (!a.ok) return a;
  if (!Array.isArray(rawRefs) || rawRefs.length > MAX_STATUS_REFS || rawRefs.some((r) => typeof r !== "string" || !kindOfRef(r))) return fail(400, `Send up to ${MAX_STATUS_REFS} record references.`);
  const refs = [...new Set(rawRefs as string[])];
  const out: Record<string, RecordStatus> = Object.fromEntries(refs.map((r) => [r, { available: false, lists: [], contact: null }]));
  if (!refs.length) return { ok: true, status: out };
  const available = await deps.exists(refs);
  const ok = refs.filter((r) => available.has(r));
  if (!ok.length) return { ok: true, status: out };

  // Records whose email / phone can be revealed: B2B people and companies, and local businesses.
  const b2b = ok.filter((r) => r.startsWith("b2b:") || r.startsWith("local:"));
  const [{ results: inLists }, links] = await Promise.all([
    deps.core
      .prepare(
        `SELECT li.entity_ref, l.id, l.name, l.system FROM json_each(?1) r CROSS JOIN list_items li ON li.entity_ref = r.value
         JOIN lists l ON l.id = li.list_id
         WHERE l.workspace_id = ?2 AND l.deleted_at IS NULL AND (l.visibility = 'workspace' OR l.created_by = ?3)
         ORDER BY l.name`,
      )
      .bind(j(ok), workspaceId, actor.userId)
      .all<{ entity_ref: string; id: string; name: string; system: string | null }>(),
    b2b.length && deps.identity
      ? deps.identity
          .prepare(
            `SELECT l.owner_ref, l.owner_type, l.role, l.contact_point_id AS cp, c.kind FROM json_each(?) r CROSS JOIN contact_links l ON l.owner_ref = r.value
             JOIN contact_points c ON c.id = l.contact_point_id WHERE l.valid_to IS NULL AND c.value_enc <> '' ORDER BY l.owner_ref, l.role, c.id`, // same order as reveals' targets()
          )
          .bind(j(b2b))
          .all<{ owner_ref: string; owner_type: "contact" | "company" | "location"; role: string; cp: string; kind: string }>()
      : null,
  ]);
  for (const r of ok) out[r].available = true;
  for (const l of inLists) out[l.entity_ref].lists.push({ id: l.id, name: l.name, saved: l.system === "saved" });

  if (links) {
    const cps = [...new Set(links.results.map((l) => l.cp))];
    const unlocked = new Set<string>();
    for (let i = 0; i < cps.length; i += 500) {
      const { results } = await deps.core
        .prepare("SELECT u.record_id, u.field FROM json_each(?) j CROSS JOIN unlocks u ON u.workspace_id = ? AND u.product = 'identity' AND u.record_type = 'cp' AND u.record_id = j.value")
        .bind(j(cps.slice(i, i + 500)), workspaceId)
        .all<{ record_id: string; field: string }>();
      for (const u of results) unlocked.add(`${u.record_id}|${u.field}`);
    }
    const byOwner = new Map<string, typeof links.results>();
    for (const l of links.results) byOwner.set(l.owner_ref, [...(byOwner.get(l.owner_ref) ?? []), l]);
    for (const ref of b2b) {
      const local = ref.startsWith("local:");
      const type = ref.startsWith("b2b:ct_") ? "contact" : "company";
      const mine = (byOwner.get(ref) ?? []).filter((l) => l.owner_type === (local ? "location" : type));
      const state = (field: "email" | "phone"): FieldState => {
        // The value a reveal would show: the first main email / phone of a business (same as
        // reveals' targets()), or for B2B the first matching role in priority order.
        const row = local ? mine.find((l) => l.role === "main" && l.kind === field) : ROLES[type][field].map((role) => mine.find((l) => l.role === role)).find(Boolean);
        if (!row) return "none";
        return unlocked.has(`${row.cp}|${row.kind}`) ? "unlocked" : "locked";
      };
      out[ref].contact = { email: state("email"), phone: state("phone") };
    }
  }
  return { ok: true, status: out };
}
