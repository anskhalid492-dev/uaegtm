-- Phase 3.1: what a reviewer decided about a match candidate, and undoing it. History stays in the
-- admin audit log (core); the decision itself is reversible (ADR-0009 §2: merges never delete).
ALTER TABLE match_candidates ADD COLUMN decision TEXT CHECK (decision IS NULL OR decision IN ('not_related','branch','duplicate'));
ALTER TABLE match_candidates ADD COLUMN relationship_id TEXT; -- org_relationships.id for a branch decision
CREATE INDEX match_candidates_status ON match_candidates (status, kind, confidence);
