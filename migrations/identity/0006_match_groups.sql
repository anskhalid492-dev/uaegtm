-- Grouped duplicate reviews (storage plan C, founder approval C-51, 2026-12-16; ADR-0009 §2 amended).
--
-- Before: every two businesses sharing a name, website domain or contact point became a pair in
-- match_candidates, so a 40-branch chain made 780 pairs (3.3 KB per business in the 20k measurement,
-- growing with the square of a chain's size) and an unusable review queue.
-- Now: businesses sharing one such value form ONE group (one row per member). A reviewer decides the
-- whole group ("branches of one business" or "not related"); any two members can still be marked as
-- duplicates. Pairs stay only for strong signals (same place, conflicting identity), at most three
-- open pairs per new record. Nothing is ever merged automatically.

CREATE TABLE match_groups (
  id          TEXT PRIMARY KEY, -- deterministic from (entity type, signal, value); the value itself is not stored
  entity_type TEXT NOT NULL CHECK (entity_type IN ('organization','person','location')),
  signal      TEXT NOT NULL CHECK (signal IN ('same_name','shared_domain','shared_phone','shared_email','shared_whatsapp')),
  members     INTEGER NOT NULL DEFAULT 0,
  -- open: to review (also after new members joined a decided group); decided: every member covered.
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','decided')),
  decision    TEXT CHECK (decision IS NULL OR decision IN ('not_related','branch')),
  head_ref    TEXT,             -- branch decision: the member whose organisation the others are branches of
  decided_by  TEXT,
  decided_at  TEXT,
  reason      TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  CHECK (status = 'open' OR (decision IS NOT NULL AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND reason IS NOT NULL))
);
CREATE INDEX match_groups_review ON match_groups (status, members);

CREATE TABLE match_group_members (
  group_id        TEXT NOT NULL,
  ref             TEXT NOT NULL, -- local:loc_…
  added_at        TEXT NOT NULL,
  relationship_id TEXT,          -- org_relationships.id created for this member by a branch decision
  PRIMARY KEY (group_id, ref)
) WITHOUT ROWID;
-- No index by member: every lookup knows the group (its id is derived from the shared value), which
-- saves a write and ~150 bytes per membership.

-- Existing pairs are kept as they are and stay reviewable (Normalise skips unchanged records, so
-- they would not be regenerated as groups).
