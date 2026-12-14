-- Credits ledger (C-43, ADR-0007). Workspace-owned universal credits.
-- Invariants are enforced by the database, so a stale or concurrent request fails as a whole
-- (D1 runs a batch as one transaction; a failing statement rolls everything back):
--   credit_accounts.balance  = SUM(credit_ledger.amount)            >= 0
--   credit_accounts.balance  = SUM(credit_lots.remaining WHERE active)
--   credit_accounts.held     = SUM(credit_holds.amount WHERE held)  >= 0
-- History tables are append-only: triggers reject UPDATE and DELETE.

CREATE TABLE credit_accounts (
  workspace_id     TEXT PRIMARY KEY REFERENCES workspaces (id),
  balance          INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  held             INTEGER NOT NULL DEFAULT 0 CHECK (held >= 0),
  spending_blocked INTEGER NOT NULL DEFAULT 0 CHECK (spending_blocked IN (0, 1)),
  review_status    TEXT NOT NULL DEFAULT 'none' CHECK (review_status IN ('none', 'review')),
  review_reason    TEXT,
  review_set_at    TEXT,
  review_set_by    TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

-- One row per allocation. Each has its own expiry; spending uses the soonest expiry first.
CREATE TABLE credit_lots (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  source       TEXT NOT NULL CHECK (source IN ('trial','subscription_monthly','subscription_annual','purchase','promotional','referral','admin_grant','refund')),
  granted      INTEGER NOT NULL CHECK (granted > 0),
  remaining    INTEGER NOT NULL CHECK (remaining >= 0 AND remaining <= granted),
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  expires_at   TEXT,
  campaign     TEXT,
  billing_ref  TEXT,
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  closed_at    TEXT,
  -- An inactive lot holds nothing: its credits were expired or taken back by an entry.
  CHECK (status = 'active' OR remaining = 0)
);
-- Expiry changes only on active lots (an expired or revoked lot stays closed).
CREATE TRIGGER credit_lots_expiry_only_active BEFORE UPDATE OF expires_at ON credit_lots
WHEN OLD.status <> 'active'
BEGIN SELECT RAISE(ABORT, 'lot_closed'); END;
-- A closed lot never reopens.
CREATE TRIGGER credit_lots_never_reopen BEFORE UPDATE OF status ON credit_lots
WHEN OLD.status <> 'active' AND NEW.status = 'active'
BEGIN SELECT RAISE(ABORT, 'lot_closed'); END;
CREATE INDEX credit_lots_spend_idx ON credit_lots (workspace_id, status, expires_at);
CREATE INDEX credit_lots_expiry_idx ON credit_lots (status, expires_at);

CREATE TABLE credit_ledger (
  seq             INTEGER PRIMARY KEY AUTOINCREMENT,
  id              TEXT NOT NULL UNIQUE,
  workspace_id    TEXT NOT NULL REFERENCES workspaces (id),
  type            TEXT NOT NULL CHECK (type IN ('grant','spend','hold','settle','release','expire','refund','admin_debit','reversal','chargeback','expiry_change')),
  amount          INTEGER NOT NULL,              -- change to the available balance (signed)
  held_change     INTEGER NOT NULL DEFAULT 0,    -- change to reserved credits (signed)
  charged         INTEGER NOT NULL DEFAULT 0,    -- credits consumed by this entry (refunds are negative)
  balance_after   INTEGER NOT NULL CHECK (balance_after >= 0),
  held_after      INTEGER NOT NULL CHECK (held_after >= 0),
  actor_type      TEXT NOT NULL CHECK (actor_type IN ('customer','admin','system','billing')),
  actor_id        TEXT,
  product         TEXT CHECK (product IS NULL OR product IN ('b2b','local','creator','platform')),
  action          TEXT,
  price_id        TEXT,
  resource_type   TEXT,
  resource_id     TEXT,
  reason          TEXT,
  idempotency_key TEXT NOT NULL,
  request_hash    TEXT NOT NULL,
  related_entry_id TEXT,
  hold_id         TEXT,
  lot_id          TEXT,
  expires_at      TEXT,
  detail          TEXT CHECK (detail IS NULL OR json_valid(detail)),
  created_at      TEXT NOT NULL,
  UNIQUE (workspace_id, idempotency_key)
);
CREATE INDEX credit_ledger_ws_idx ON credit_ledger (workspace_id, seq);
CREATE INDEX credit_ledger_created_idx ON credit_ledger (created_at);
CREATE INDEX credit_ledger_actor_idx ON credit_ledger (workspace_id, actor_id, created_at);
-- A spend can be refunded or reversed once.
CREATE UNIQUE INDEX credit_ledger_one_correction ON credit_ledger (related_entry_id) WHERE type IN ('refund', 'reversal');
CREATE TRIGGER credit_ledger_no_update BEFORE UPDATE ON credit_ledger BEGIN SELECT RAISE(ABORT, 'ledger_append_only'); END;
CREATE TRIGGER credit_ledger_no_delete BEFORE DELETE ON credit_ledger BEGIN SELECT RAISE(ABORT, 'ledger_append_only'); END;

-- Which lots each entry drew from (negative) or returned to (positive).
CREATE TABLE credit_lot_moves (
  entry_id TEXT NOT NULL REFERENCES credit_ledger (id),
  lot_id   TEXT NOT NULL REFERENCES credit_lots (id),
  amount   INTEGER NOT NULL CHECK (amount <> 0),
  PRIMARY KEY (entry_id, lot_id)
);
CREATE INDEX credit_lot_moves_lot_idx ON credit_lot_moves (lot_id);
CREATE TRIGGER credit_lot_moves_no_update BEFORE UPDATE ON credit_lot_moves BEGIN SELECT RAISE(ABORT, 'ledger_append_only'); END;
CREATE TRIGGER credit_lot_moves_no_delete BEFORE DELETE ON credit_lot_moves BEGIN SELECT RAISE(ABORT, 'ledger_append_only'); END;

-- Reservations for slow jobs. A closed hold can never be closed again (settle/release races).
CREATE TABLE credit_holds (
  id            TEXT PRIMARY KEY,
  workspace_id  TEXT NOT NULL REFERENCES workspaces (id),
  entry_id      TEXT NOT NULL REFERENCES credit_ledger (id),
  amount        INTEGER NOT NULL CHECK (amount > 0),
  status        TEXT NOT NULL DEFAULT 'held' CHECK (status IN ('held','settled','released','timed_out')),
  action        TEXT NOT NULL,
  product       TEXT NOT NULL,
  price_id      TEXT,
  actor_id      TEXT,
  resource_type TEXT,
  resource_id   TEXT,
  deadline      TEXT NOT NULL,
  charged       INTEGER CHECK (charged IS NULL OR charged >= 0),
  created_at    TEXT NOT NULL,
  closed_at     TEXT,
  closed_entry_id TEXT
);
CREATE INDEX credit_holds_open_idx ON credit_holds (status, deadline);
CREATE INDEX credit_holds_ws_idx ON credit_holds (workspace_id, status);
CREATE TRIGGER credit_holds_close_once BEFORE UPDATE OF status, deadline, amount ON credit_holds
WHEN OLD.status <> 'held'
BEGIN SELECT RAISE(ABORT, 'hold_closed'); END;

-- Billable actions and their versioned prices. Prices are append-only: a change is a new version.
CREATE TABLE credit_actions (
  key        TEXT PRIMARY KEY,
  product    TEXT NOT NULL CHECK (product IN ('b2b','local','creator','platform')),
  name       TEXT NOT NULL,
  unit       TEXT NOT NULL CHECK (unit IN ('field','record','request','row','job')),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE credit_prices (
  id           TEXT PRIMARY KEY,
  action_key   TEXT NOT NULL REFERENCES credit_actions (key),
  version      INTEGER NOT NULL CHECK (version >= 1),
  credits      INTEGER NOT NULL CHECK (credits >= 0),
  description  TEXT NOT NULL,
  enabled      INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  is_test      INTEGER NOT NULL CHECK (is_test IN (0, 1)),
  effective_at TEXT NOT NULL,
  reason       TEXT NOT NULL,
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  UNIQUE (action_key, version)
);
CREATE INDEX credit_prices_current_idx ON credit_prices (action_key, effective_at);
CREATE TRIGGER credit_prices_no_update BEFORE UPDATE ON credit_prices BEGIN SELECT RAISE(ABORT, 'prices_append_only'); END;
CREATE TRIGGER credit_prices_no_delete BEFORE DELETE ON credit_prices BEGIN SELECT RAISE(ABORT, 'prices_append_only'); END;

-- Permanent workspace entitlements: an entity's field, not a particular value. Reads must still
-- check that the record is available (not deleted, suppressed or restricted).
CREATE TABLE unlocks (
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  product      TEXT NOT NULL CHECK (product IN ('b2b','local','creator')),
  record_type  TEXT NOT NULL,
  record_id    TEXT NOT NULL,
  field        TEXT NOT NULL,
  entry_id     TEXT NOT NULL REFERENCES credit_ledger (id),
  price_id     TEXT,
  unlocked_by  TEXT,
  unlocked_at  TEXT NOT NULL,
  PRIMARY KEY (workspace_id, product, record_type, record_id, field)
);
CREATE INDEX unlocks_entry_idx ON unlocks (entry_id);

-- Per-member spending controls (foundation; owner screens come later).
CREATE TABLE credit_member_limits (
  workspace_id     TEXT NOT NULL REFERENCES workspaces (id),
  user_id          TEXT NOT NULL,
  spending_enabled INTEGER NOT NULL DEFAULT 1 CHECK (spending_enabled IN (0, 1)),
  monthly_limit    INTEGER CHECK (monthly_limit IS NULL OR monthly_limit >= 0),
  updated_by       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);

-- Credits that couldn't be taken back after a chargeback (recorded, never a negative balance).
CREATE TABLE credit_shortfalls (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  lot_id       TEXT NOT NULL REFERENCES credit_lots (id),
  entry_id     TEXT NOT NULL REFERENCES credit_ledger (id),
  amount       INTEGER NOT NULL CHECK (amount > 0),
  reason       TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution   TEXT,
  created_at   TEXT NOT NULL,
  resolved_at  TEXT,
  resolved_by  TEXT
);

-- Failed attempts, for monitoring only (IDs and codes, no personal data). Pruned after 90 days.
CREATE TABLE credit_failures (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT,
  actor_id     TEXT,
  action       TEXT,
  code         TEXT NOT NULL,
  detail       TEXT CHECK (detail IS NULL OR json_valid(detail)),
  created_at   TEXT NOT NULL
);
CREATE INDEX credit_failures_created_idx ON credit_failures (created_at);

-- Trial decisions: every attempt is recorded (granted, denied and why, or an admin override).
CREATE TABLE trial_attempts (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  user_id      TEXT NOT NULL,
  email_domain TEXT NOT NULL,
  outcome      TEXT NOT NULL CHECK (outcome IN ('granted','override','denied_person','denied_domain','disabled')),
  lot_id       TEXT REFERENCES credit_lots (id),
  decided_by   TEXT,
  reason       TEXT,
  created_at   TEXT NOT NULL
);
CREATE INDEX trial_attempts_domain_idx ON trial_attempts (email_domain, outcome);
CREATE INDEX trial_attempts_created_idx ON trial_attempts (created_at);
-- One automatic trial per person, even if two workspaces are created at once.
CREATE UNIQUE INDEX trial_attempts_one_per_person ON trial_attempts (user_id) WHERE outcome = 'granted';

-- Billable actions. All first prices are TEST VALUES (is_test = 1) until pricing is final (O-03).
INSERT INTO credit_actions (key, product, name, unit, sort_order) VALUES
  ('b2b.email_reveal',         'b2b',      'Business email reveal',               'field',   10),
  ('b2b.phone_reveal',         'b2b',      'Professional phone number reveal',    'field',   20),
  ('local.contact_reveal',     'local',    'Local business contact reveal',       'field',   30),
  ('creator.contact_reveal',   'creator',  'Creator contact reveal',              'field',   40),
  ('platform.email_verification','platform','Email verification',                 'request', 50),
  ('b2b.contact_enrichment',   'b2b',      'Contact enrichment',                  'record',  60),
  ('b2b.company_enrichment',   'b2b',      'Company enrichment',                  'record',  70),
  ('platform.ai_research',     'platform', 'AI-powered research',                 'job',     80),
  ('b2b.signals',              'b2b',      'Advanced business intelligence signals','record', 90),
  ('platform.api_request',     'platform', 'API request',                         'request', 100),
  ('platform.csv_export',      'platform', 'CSV export',                          'row',     110);

INSERT INTO credit_prices (id, action_key, version, credits, description, enabled, is_test, effective_at, reason, created_by, created_at)
SELECT lower(hex(randomblob(16))), key, 1,
       CASE key WHEN 'platform.csv_export' THEN 0 WHEN 'platform.api_request' THEN 0 ELSE 1 END,
       CASE key WHEN 'platform.csv_export' THEN 'Exports of unlocked fields are free; fields not yet unlocked are charged as unlocks (D10).'
                ELSE 'Test value. Not a commercial price.' END,
       0, 1, '2026-12-14T00:00:00.000Z', 'Initial test configuration (migration 0009)', 'system', '2026-12-14T00:00:00.000Z'
FROM credit_actions;
