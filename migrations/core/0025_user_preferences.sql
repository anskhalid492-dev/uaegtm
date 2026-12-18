-- Personal profile extras, preferences and first-time setup progress (founder approval 2026-12-18:
-- team, settings and onboarding briefs). One row per customer; personal only, never shared with a
-- workspace. Workspace facts stay on `workspaces` (plus the new logo key below).
-- Only settings the app actually uses are stored: language, timezone and date format are not, since
-- the app is English-only and shows UAE time everywhere.
-- Additive only. Rollback: DROP TABLE user_preferences; ALTER TABLE workspaces DROP COLUMN logo_key
-- (nothing references either).
CREATE TABLE user_preferences (
  user_id                  TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  job_title                TEXT CHECK (job_title IS NULL OR length(job_title) BETWEEN 1 AND 80),
  phone                    TEXT CHECK (phone IS NULL OR (length(phone) BETWEEN 7 AND 20 AND phone GLOB '+[0-9]*')),
  -- Private R2 key of the profile photo (served only through an authenticated route).
  avatar_key               TEXT CHECK (avatar_key IS NULL OR avatar_key GLOB 'avatars/*'),
  default_search           TEXT CHECK (default_search IS NULL OR default_search IN ('people', 'companies', 'local')),
  page_size                INTEGER CHECK (page_size IS NULL OR page_size IN (10, 25, 50, 100)),
  -- Onboarding answers: preferences for suggestions only, never access restrictions.
  objectives               TEXT CHECK (objectives IS NULL OR (json_valid(objectives) AND json_type(objectives) = 'array' AND length(objectives) <= 400)),
  target_emirates          TEXT CHECK (target_emirates IS NULL OR (json_valid(target_emirates) AND json_type(target_emirates) = 'array' AND length(target_emirates) <= 200)),
  onboarding_step          INTEGER NOT NULL DEFAULT 1 CHECK (onboarding_step BETWEEN 1 AND 5),
  onboarding_completed_at  TEXT,
  created_at               TEXT NOT NULL,
  updated_at               TEXT NOT NULL
);

-- People who finished the earlier one-page setup are not asked again.
INSERT INTO user_preferences (user_id, onboarding_step, onboarding_completed_at, created_at, updated_at)
SELECT user_id, 5, onboarded_at, onboarded_at, onboarded_at FROM customer_profiles WHERE onboarded_at IS NOT NULL;

-- Private R2 key of the workspace logo (served only through an authenticated route).
ALTER TABLE workspaces ADD COLUMN logo_key TEXT CHECK (logo_key IS NULL OR logo_key GLOB 'logos/*');
