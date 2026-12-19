-- Pay-as-you-go pricing (founder brief, 2026-12-19; C-86). One-time credit packs only: no
-- subscriptions, renewals or recurring billing. Packs get a catalog group (main packages or top-ups)
-- and a best-value flag. Prices stay TEST prices (billing_prices.is_test = 1 is a CHECK; live payments
-- need a separate, reviewed change and founder approval). Old test packs are hidden, never deleted
-- (orders point at them).

ALTER TABLE billing_packs ADD COLUMN catalog TEXT NOT NULL DEFAULT 'main' CHECK (catalog IN ('main', 'topup'));
ALTER TABLE billing_packs ADD COLUMN best_value INTEGER NOT NULL DEFAULT 0 CHECK (best_value IN (0, 1));
ALTER TABLE billing_packs ADD COLUMN updated_at TEXT;

UPDATE billing_packs SET active = 0, updated_at = '2026-12-19T00:00:00.000Z' WHERE id IN ('pack_100', 'pack_500', 'pack_1000');

INSERT INTO billing_packs (id, kind, name, credits, active, sort, created_at, catalog, best_value, updated_at) VALUES
  ('pack_starter',   'credit_pack', 'Starter',  2000,  1, 10, '2026-12-19T00:00:00.000Z', 'main', 0, '2026-12-19T00:00:00.000Z'),
  ('pack_growth',    'credit_pack', 'Growth',   5000,  1, 20, '2026-12-19T00:00:00.000Z', 'main', 0, '2026-12-19T00:00:00.000Z'),
  ('pack_business',  'credit_pack', 'Business', 20000, 1, 30, '2026-12-19T00:00:00.000Z', 'main', 1, '2026-12-19T00:00:00.000Z'),
  ('topup_500',      'credit_pack', '500 credits',    500,   1, 110, '2026-12-19T00:00:00.000Z', 'topup', 0, '2026-12-19T00:00:00.000Z'),
  ('topup_1000',     'credit_pack', '1,000 credits',  1000,  1, 120, '2026-12-19T00:00:00.000Z', 'topup', 0, '2026-12-19T00:00:00.000Z'),
  ('topup_2000',     'credit_pack', '2,000 credits',  2000,  1, 130, '2026-12-19T00:00:00.000Z', 'topup', 0, '2026-12-19T00:00:00.000Z'),
  ('topup_5000',     'credit_pack', '5,000 credits',  5000,  1, 140, '2026-12-19T00:00:00.000Z', 'topup', 0, '2026-12-19T00:00:00.000Z'),
  ('topup_10000',    'credit_pack', '10,000 credits', 10000, 1, 150, '2026-12-19T00:00:00.000Z', 'topup', 0, '2026-12-19T00:00:00.000Z'),
  ('topup_20000',    'credit_pack', '20,000 credits', 20000, 1, 160, '2026-12-19T00:00:00.000Z', 'topup', 0, '2026-12-19T00:00:00.000Z');

-- AED in fils (minor units). Test prices for Stripe's test mode.
INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, provider_ref, reason, created_by, created_at) VALUES
  ('bpr_stripe_starter_v1',  'pack_starter',  'stripe', 1, 9900,  'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_growth_v1',   'pack_growth',   'stripe', 1, 24900, 'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_business_v1', 'pack_business', 'stripe', 1, 49900, 'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_t500_v1',     'topup_500',     'stripe', 1, 3500,  'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_t1000_v1',    'topup_1000',    'stripe', 1, 5900,  'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_t2000_v1',    'topup_2000',    'stripe', 1, 9900,  'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_t5000_v1',    'topup_5000',    'stripe', 1, 24900, 'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_t10000_v1',   'topup_10000',   'stripe', 1, 34900, 'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z'),
  ('bpr_stripe_t20000_v1',   'topup_20000',   'stripe', 1, 49900, 'AED', 1, 1, NULL, 'Founder pricing 2026-12-19 (test mode)', 'system', '2026-12-19T00:00:00.000Z');

-- Reveal costs (email 1 credit, phone 2 credits) are NOT set here: an enabled price fails production's
-- launch-readiness check (C-43, prices stay disabled until launch). They are set as new price versions in
-- Admin → Credit management → Prices, on staging first.
