// Review-group writes for a whole Normalise chunk as three statements, whatever the number of groups
// (statement count, not rows, is what made large chunks slow; C-53 §4). Never merges anything.
import type { Db, DbStatement } from "@/lib/db/types";

export type GroupWrite = { id: string; entityType: "location" | "contact" | "company"; signal: string; refs: string[] };

/**
 * Creates missing groups, adds members (members already in a group are skipped by the insert itself:
 * no read to find them, no write for them), then recounts only groups whose count changed. A group
 * already reviewed reopens when someone new joins (earlier decisions for existing members stay).
 */
export function groupStatements(identity: Db, groups: GroupWrite[], at: string): DbStatement[] {
  if (!groups.length) return [];
  const ids = JSON.stringify(groups.map((g) => g.id));
  const count = "(SELECT COUNT(*) FROM match_group_members m WHERE m.group_id = match_groups.id)";
  return [
    identity
      .prepare("INSERT INTO match_groups (id, entity_type, signal, members, created_at, updated_at) SELECT value->>0, value->>1, value->>2, 0, ?2, ?2 FROM json_each(?1) WHERE true ON CONFLICT (id) DO NOTHING")
      .bind(JSON.stringify(groups.map((g) => [g.id, g.entityType, g.signal])), at),
    identity
      .prepare("INSERT INTO match_group_members (group_id, ref, added_at) SELECT value->>0, value->>1, ?2 FROM json_each(?1) WHERE true ON CONFLICT DO NOTHING")
      .bind(JSON.stringify(groups.flatMap((g) => g.refs.map((r) => [g.id, r]))), at),
    identity
      .prepare(`UPDATE match_groups SET status = CASE WHEN ${count} > members THEN 'open' ELSE status END, members = ${count}, updated_at = ?2 WHERE id IN (SELECT value FROM json_each(?1)) AND members <> ${count}`)
      .bind(ids, at),
  ];
}
