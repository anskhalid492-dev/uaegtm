-- Top-up cleanup (founder approval, 2026-12-20). No top-up repeats a main package's credit amount, and
-- ALL top-ups stay switched off (hidden on Pricing, refused at checkout) until the founder approves
-- their prices and turns each on in Admin → Credit management → Credit packs. Starter, Growth and
-- Business are unchanged. Nothing is deleted: old rows are hidden (orders point at packs).
-- Rollback: set active back on the rows below.

UPDATE billing_packs SET active = 0, updated_at = '2026-12-20T00:00:00.000Z' WHERE catalog = 'topup';

INSERT INTO billing_packs (id, kind, name, credits, active, sort, created_at, catalog, best_value, updated_at) VALUES
  ('topup_3000',  'credit_pack', '3,000 credits',  3000,  0, 125, '2026-12-20T00:00:00.000Z', 'topup', 0, '2026-12-20T00:00:00.000Z'),
  ('topup_7500',  'credit_pack', '7,500 credits',  7500,  0, 145, '2026-12-20T00:00:00.000Z', 'topup', 0, '2026-12-20T00:00:00.000Z'),
  ('topup_15000', 'credit_pack', '15,000 credits', 15000, 0, 155, '2026-12-20T00:00:00.000Z', 'topup', 0, '2026-12-20T00:00:00.000Z');

-- Proposed prices, AED in fils, Stripe TEST mode (is_test = 1). The packs above stay off.
INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, provider_ref, reason, created_by, created_at) VALUES
  ('bpr_stripe_t3000_v1',  'topup_3000',  'stripe', 1, 15900, 'AED', 1, 1, NULL, 'Proposed top-up price 2026-12-20 (test mode, pack off until approved)', 'system', '2026-12-20T00:00:00.000Z'),
  ('bpr_stripe_t7500_v1',  'topup_7500',  'stripe', 1, 29900, 'AED', 1, 1, NULL, 'Proposed top-up price 2026-12-20 (test mode, pack off until approved)', 'system', '2026-12-20T00:00:00.000Z'),
  ('bpr_stripe_t15000_v1', 'topup_15000', 'stripe', 1, 44900, 'AED', 1, 1, NULL, 'Proposed top-up price 2026-12-20 (test mode, pack off until approved)', 'system', '2026-12-20T00:00:00.000Z');
