-- Phase 4.1 billing core (C-59, C-60, C-61). One-time credit packs, test mode only.
-- Personal data: none. No payloads, names, emails, addresses or card details are stored (B7, P4-5):
-- only provider ids, our ids, amounts, currency, statuses and times.
-- Subscription-ready (B2): packs carry a `kind` and payments are not tied only to one-off orders,
-- but only `credit_pack` exists and nothing here implements subscriptions.

CREATE TABLE billing_packs (
  id          TEXT PRIMARY KEY,                                   -- e.g. pack_100
  kind        TEXT NOT NULL CHECK (kind IN ('credit_pack')),
  name        TEXT NOT NULL,
  credits     INTEGER NOT NULL CHECK (credits > 0),
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

-- Versioned prices per pack and provider; append-only. Every price is a TEST price (P4-7): the
-- CHECK below means a live price can't exist until a reviewed migration removes it.
CREATE TABLE billing_prices (
  id            TEXT PRIMARY KEY,
  pack_id       TEXT NOT NULL REFERENCES billing_packs (id),
  provider      TEXT NOT NULL CHECK (provider IN ('stripe', 'dodo')),
  version       INTEGER NOT NULL CHECK (version > 0),
  amount_minor  INTEGER NOT NULL CHECK (amount_minor > 0),
  currency      TEXT NOT NULL CHECK (length(currency) = 3 AND currency = upper(currency)),
  is_test       INTEGER NOT NULL CHECK (is_test = 1),
  active        INTEGER NOT NULL CHECK (active IN (0, 1)),
  provider_ref  TEXT,                                             -- provider product/price id when the provider needs one (Dodo)
  reason        TEXT NOT NULL,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  UNIQUE (pack_id, provider, version)
);
CREATE INDEX billing_prices_current ON billing_prices (pack_id, provider, version DESC);
CREATE TRIGGER billing_prices_no_update BEFORE UPDATE ON billing_prices BEGIN SELECT RAISE(ABORT, 'billing_prices_append_only'); END;
CREATE TRIGGER billing_prices_no_delete BEFORE DELETE ON billing_prices BEGIN SELECT RAISE(ABORT, 'billing_prices_append_only'); END;

-- Our order: what was sold, fixed at creation (pack, price version, amount, currency, credits, mode).
CREATE TABLE billing_orders (
  id                   TEXT PRIMARY KEY,                          -- ord_<24 hex>
  workspace_id         TEXT NOT NULL REFERENCES workspaces (id),
  user_id              TEXT NOT NULL,
  idempotency_key      TEXT NOT NULL,
  pack_id              TEXT NOT NULL REFERENCES billing_packs (id),
  price_id             TEXT NOT NULL REFERENCES billing_prices (id),
  provider             TEXT NOT NULL CHECK (provider IN ('stripe', 'dodo')),
  credits              INTEGER NOT NULL CHECK (credits > 0),
  amount_minor         INTEGER NOT NULL CHECK (amount_minor > 0),
  currency             TEXT NOT NULL,
  mode                 TEXT NOT NULL CHECK (mode IN ('test', 'live')),
  environment          TEXT NOT NULL CHECK (environment IN ('production', 'staging', 'development')),
  status               TEXT NOT NULL CHECK (status IN ('created', 'pending', 'paid', 'failed', 'expired', 'cancelled', 'needs_review')),
  provider_session_id  TEXT,
  review_reason        TEXT,                                      -- machine code, e.g. amount_mismatch
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  paid_at              TEXT,
  UNIQUE (workspace_id, idempotency_key),
  CHECK (mode = 'test')                                           -- live payments are not approved (C-61)
);
CREATE UNIQUE INDEX billing_orders_session ON billing_orders (provider, provider_session_id) WHERE provider_session_id IS NOT NULL;
CREATE INDEX billing_orders_workspace ON billing_orders (workspace_id, created_at DESC);
CREATE INDEX billing_orders_open ON billing_orders (status, created_at) WHERE status IN ('created', 'pending');

-- A verified, successful payment. One row per provider payment: the second line of defence after
-- the ledger's idempotency key against granting twice (P4-1).
CREATE TABLE billing_payments (
  id                   TEXT PRIMARY KEY,                          -- pay_<24 hex>
  workspace_id         TEXT NOT NULL REFERENCES workspaces (id),
  order_id             TEXT REFERENCES billing_orders (id),       -- nullable: subscription-ready
  provider             TEXT NOT NULL CHECK (provider IN ('stripe', 'dodo')),
  provider_payment_id  TEXT NOT NULL,
  amount_minor         INTEGER NOT NULL CHECK (amount_minor > 0),
  currency             TEXT NOT NULL,
  credits_granted      INTEGER NOT NULL CHECK (credits_granted > 0),
  credit_lot_id        TEXT NOT NULL REFERENCES credit_lots (id),
  ledger_entry_id      TEXT NOT NULL REFERENCES credit_ledger (id),
  refunded_minor       INTEGER NOT NULL DEFAULT 0 CHECK (refunded_minor >= 0),
  disputed             INTEGER NOT NULL DEFAULT 0 CHECK (disputed IN (0, 1)),
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  UNIQUE (provider, provider_payment_id),
  CHECK (refunded_minor <= amount_minor)
);
CREATE UNIQUE INDEX billing_payments_order ON billing_payments (order_id) WHERE order_id IS NOT NULL;

CREATE TABLE billing_refunds (
  id                  TEXT PRIMARY KEY,
  payment_id          TEXT NOT NULL REFERENCES billing_payments (id),
  workspace_id        TEXT NOT NULL REFERENCES workspaces (id),
  provider            TEXT NOT NULL CHECK (provider IN ('stripe', 'dodo')),
  provider_refund_id  TEXT,                                       -- set once the provider has it
  amount_minor        INTEGER NOT NULL CHECK (amount_minor > 0),
  currency            TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('requested', 'pending', 'succeeded', 'failed')),
  initiated_by        TEXT NOT NULL,                              -- admin email, or 'provider' (dashboard)
  reason              TEXT,
  idempotency_key     TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);
CREATE UNIQUE INDEX billing_refunds_provider ON billing_refunds (provider, provider_refund_id) WHERE provider_refund_id IS NOT NULL;
CREATE UNIQUE INDEX billing_refunds_key ON billing_refunds (idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE billing_disputes (
  id                   TEXT PRIMARY KEY,
  payment_id           TEXT NOT NULL REFERENCES billing_payments (id),
  workspace_id         TEXT NOT NULL REFERENCES workspaces (id),
  provider             TEXT NOT NULL CHECK (provider IN ('stripe', 'dodo')),
  provider_dispute_id  TEXT NOT NULL,
  amount_minor         INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency             TEXT NOT NULL,
  status               TEXT NOT NULL CHECK (status IN ('open', 'won', 'lost')),
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  UNIQUE (provider, provider_dispute_id)
);

-- Webhook inbox: metadata only (B7). The provider's payload is never stored.
CREATE TABLE billing_events (
  id           TEXT PRIMARY KEY,
  provider     TEXT NOT NULL CHECK (provider IN ('stripe', 'dodo')),
  event_id     TEXT NOT NULL,
  type         TEXT NOT NULL,
  mode         TEXT NOT NULL CHECK (mode IN ('test', 'live')),
  object_id    TEXT,                                              -- provider object id (payment, session, refund, dispute)
  received_at  TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('received', 'processed', 'ignored', 'unmatched', 'failed')),
  attempts     INTEGER NOT NULL DEFAULT 0,
  last_error   TEXT,                                              -- short machine code, never payload content
  processed_at TEXT,
  UNIQUE (provider, event_id)
);
CREATE INDEX billing_events_status ON billing_events (status, received_at);

-- Admin review actions (B3–B5): proposals only. Nothing in the ledger changes until a decision.
CREATE TABLE billing_reviews (
  id                TEXT PRIMARY KEY,                             -- rev_<24 hex>
  workspace_id      TEXT REFERENCES workspaces (id),              -- NULL only for 'unmatched' (no workspace known)
  payment_id        TEXT REFERENCES billing_payments (id),
  order_id          TEXT REFERENCES billing_orders (id),
  kind              TEXT NOT NULL CHECK (kind IN ('refund_takeback', 'dispute_takeback', 'dispute_won', 'duplicate', 'mismatch', 'unmatched')),
  source_ref        TEXT NOT NULL,                                -- our refund / dispute / order id, or '<provider>:<object id>' for unmatched
  proposed_credits  INTEGER NOT NULL DEFAULT 0 CHECK (proposed_credits >= 0),
  basis             TEXT,                                         -- JSON of the calculation inputs (§5.3), no personal data
  status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'decided')),
  created_at        TEXT NOT NULL,
  decided_at        TEXT,
  UNIQUE (kind, source_ref),
  CHECK (workspace_id IS NOT NULL OR kind = 'unmatched'),
  CHECK (kind IN ('refund_takeback', 'dispute_takeback') OR proposed_credits = 0)  -- only take-backs move credits
);
CREATE INDEX billing_reviews_open ON billing_reviews (status, created_at);

-- Every decision, append-only (P4-3): admin, original proposed amount, approved amount, reason, time.
CREATE TABLE billing_review_decisions (
  id                TEXT PRIMARY KEY,
  review_id         TEXT NOT NULL UNIQUE REFERENCES billing_reviews (id),
  admin_email       TEXT NOT NULL,
  decision          TEXT NOT NULL CHECK (decision IN ('approve', 'reduce', 'dismiss')),
  proposed_credits  INTEGER NOT NULL CHECK (proposed_credits >= 0),
  approved_credits  INTEGER NOT NULL CHECK (approved_credits >= 0),
  reason            TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 500),
  ledger_entry_id   TEXT REFERENCES credit_ledger (id),
  created_at        TEXT NOT NULL,
  CHECK (approved_credits <= proposed_credits),
  CHECK (decision <> 'approve' OR approved_credits = proposed_credits),
  CHECK (decision <> 'reduce' OR approved_credits < proposed_credits),
  CHECK (decision <> 'dismiss' OR approved_credits = 0)
);
CREATE TRIGGER billing_review_decisions_no_update BEFORE UPDATE ON billing_review_decisions BEGIN SELECT RAISE(ABORT, 'billing_decisions_append_only'); END;
CREATE TRIGGER billing_review_decisions_no_delete BEFORE DELETE ON billing_review_decisions BEGIN SELECT RAISE(ABORT, 'billing_decisions_append_only'); END;
-- A decision must match its open review's proposal; the review then closes in the same batch.
CREATE TRIGGER billing_review_decisions_match BEFORE INSERT ON billing_review_decisions
BEGIN
  SELECT RAISE(ABORT, 'review_not_open') WHERE NOT EXISTS (SELECT 1 FROM billing_reviews WHERE id = NEW.review_id AND status = 'open');
  SELECT RAISE(ABORT, 'proposal_mismatch') WHERE NEW.proposed_credits <> (SELECT proposed_credits FROM billing_reviews WHERE id = NEW.review_id);
END;
CREATE TRIGGER billing_reviews_close_once BEFORE UPDATE OF status ON billing_reviews
WHEN OLD.status = 'decided'
BEGIN SELECT RAISE(ABORT, 'review_closed'); END;

-- Test credit packs (P4-7). Prices are test values in AED, never live commercial prices.
INSERT INTO billing_packs (id, kind, name, credits, active, sort, created_at) VALUES
  ('pack_100',  'credit_pack', '100 credits',   100, 1, 1, '2026-12-16T00:00:00.000Z'),
  ('pack_500',  'credit_pack', '500 credits',   500, 1, 2, '2026-12-16T00:00:00.000Z'),
  ('pack_1000', 'credit_pack', '1,000 credits', 1000, 1, 3, '2026-12-16T00:00:00.000Z');
INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, provider_ref, reason, created_by, created_at) VALUES
  ('bpr_stripe_100_v1',  'pack_100',  'stripe', 1, 1000, 'AED', 1, 1, NULL, 'Test value (P4-7)', 'system', '2026-12-16T00:00:00.000Z'),
  ('bpr_stripe_500_v1',  'pack_500',  'stripe', 1, 4500, 'AED', 1, 1, NULL, 'Test value (P4-7)', 'system', '2026-12-16T00:00:00.000Z'),
  ('bpr_stripe_1000_v1', 'pack_1000', 'stripe', 1, 8000, 'AED', 1, 1, NULL, 'Test value (P4-7)', 'system', '2026-12-16T00:00:00.000Z');
