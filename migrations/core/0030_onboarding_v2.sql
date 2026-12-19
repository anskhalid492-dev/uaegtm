-- Onboarding v2 (founder brief and approval, 2026-12-20): five steps (Profile, Workspace, Target market,
-- Preferences, Finish). Company preferences now belong to the WORKSPACE, personal facts to the person.
-- Preferences only shape suggestions; they never restrict search or data access.
-- Additive only. Rollback: DROP TABLE workspace_preferences (nothing references it); the two new
-- user_preferences columns can stay unused. Earlier answers (objectives, personal target emirates) are
-- kept untouched.

CREATE TABLE workspace_preferences (
  workspace_id    TEXT PRIMARY KEY REFERENCES workspaces (id) ON DELETE CASCADE,
  -- "ALL" or emirate codes from `emirates`.
  target_emirates TEXT CHECK (target_emirates IS NULL OR (json_valid(target_emirates) AND json_type(target_emirates) = 'array' AND length(target_emirates) <= 200)),
  -- Industry names from the workspace industry list (validated in code).
  business_types  TEXT CHECK (business_types IS NULL OR (json_valid(business_types) AND json_type(business_types) = 'array' AND length(business_types) <= 1200)),
  -- Seniority codes used by People search (owner, founder, c_suite, ...).
  contact_levels  TEXT CHECK (contact_levels IS NULL OR (json_valid(contact_levels) AND json_type(contact_levels) = 'array' AND length(contact_levels) <= 300)),
  -- Free keywords, at most 20 of up to 40 characters (validated in code).
  keywords        TEXT CHECK (keywords IS NULL OR (json_valid(keywords) AND json_type(keywords) = 'array' AND length(keywords) <= 1200)),
  updated_by      TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  updated_at      TEXT NOT NULL
);

-- Personal: what the person does at their company (asked in step 2), and when they skipped setup.
ALTER TABLE user_preferences ADD COLUMN company_role TEXT CHECK (company_role IS NULL OR length(company_role) BETWEEN 1 AND 40);
ALTER TABLE user_preferences ADD COLUMN onboarding_skipped_at TEXT;

-- Carry target markets people already chose over to the workspaces they own (copy, never move).
INSERT INTO workspace_preferences (workspace_id, target_emirates, updated_by, updated_at)
SELECT w.id, p.target_emirates, p.user_id, p.updated_at
  FROM user_preferences p
  JOIN workspace_members m ON m.user_id = p.user_id AND m.role = 'owner'
  JOIN workspaces w ON w.id = m.workspace_id AND w.status <> 'deleted'
 WHERE p.target_emirates IS NOT NULL
ON CONFLICT (workspace_id) DO NOTHING;
