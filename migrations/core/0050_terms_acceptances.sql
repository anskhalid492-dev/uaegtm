-- Terms of Service and Privacy Policy acceptance per customer (founder, 2026-12-28: "add terms and privacy check
-- on signup page"). One row per person per published version of the legal texts (LEGAL_UPDATED). Append-only:
-- a row records that this signed-in person accepted that version, when, and where (sign-up form or first-time
-- setup). Customer accounts are deleted with their rows (privacy requests delete the user).
CREATE TABLE terms_acceptances (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  accepted_at TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('sign_up', 'onboarding')),
  PRIMARY KEY (user_id, version)
);

CREATE TRIGGER terms_acceptances_no_update BEFORE UPDATE ON terms_acceptances
BEGIN
  SELECT RAISE(ABORT, 'terms acceptances are append-only');
END;
