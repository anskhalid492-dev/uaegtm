-- Add-on credits on an order (C-127): a top-up pack chosen on a main pack at checkout, paid in the same
-- payment. The order's credits and amount_minor stay the totals the provider must confirm (P4-1); these
-- columns record what the add-on was, priced on the server from billing_prices at the time of the order.
-- Either all four are set or none.
ALTER TABLE billing_orders ADD COLUMN addon_pack_id TEXT REFERENCES billing_packs (id);
ALTER TABLE billing_orders ADD COLUMN addon_price_id TEXT REFERENCES billing_prices (id);
ALTER TABLE billing_orders ADD COLUMN addon_credits INTEGER CHECK (addon_credits IS NULL OR (addon_credits > 0 AND addon_pack_id IS NOT NULL AND addon_price_id IS NOT NULL));
ALTER TABLE billing_orders ADD COLUMN addon_amount_minor INTEGER CHECK (addon_amount_minor IS NULL OR (addon_amount_minor > 0 AND addon_credits IS NOT NULL));
