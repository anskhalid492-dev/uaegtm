-- Email verification on reveal (C-80, P-21). Additive; rollback: DROP TABLE email_verification_events;
-- DROP TABLE email_verifications; DELETE FROM app_settings WHERE key = 'email_verification'.
--
-- The cache holds no address: only an HMAC fingerprint of the normalised address (PRIVACY_HASH_KEY_n,
-- key_version recorded), the normalised status and a short provider category. A row with status NULL
-- is only an in-progress lease (one request verifies, concurrent ones wait for its result).
CREATE TABLE email_verifications (
  fingerprint TEXT PRIMARY KEY CHECK (length(fingerprint) = 64),
  key_version INTEGER NOT NULL CHECK (key_version >= 1),
  status TEXT CHECK (status IS NULL OR status IN ('valid', 'invalid', 'disposable', 'catch_all', 'unknown')),
  provider TEXT CHECK (provider IS NULL OR length(provider) <= 60),
  provider_category TEXT CHECK (provider_category IS NULL OR length(provider_category) <= 60),
  verified_at TEXT,
  expires_at TEXT,
  cost_units REAL CHECK (cost_units IS NULL OR cost_units >= 0),
  lease_id TEXT,
  lease_until TEXT,
  updated_at TEXT NOT NULL,
  CHECK ((status IS NULL) = (verified_at IS NULL) AND (status IS NULL) = (expires_at IS NULL))
);

-- One row per verification attempt or cache use, for Admin → Email verification. No address, no
-- provider response body.
CREATE TABLE email_verification_events (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  workspace_id TEXT,
  fingerprint TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('valid', 'invalid', 'disposable', 'catch_all', 'unknown', 'timeout', 'rate_limited', 'auth_error', 'provider_error', 'bad_response', 'not_configured', 'busy')),
  cache_hit INTEGER NOT NULL DEFAULT 0 CHECK (cache_hit IN (0, 1)),
  latency_ms INTEGER,
  http_status INTEGER,
  provider TEXT,
  cost_units REAL
);
CREATE INDEX email_verification_events_at ON email_verification_events (at);
