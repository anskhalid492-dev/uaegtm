-- Staging preview (never production), as for B2B (b2b/0003): a synthetic batch published on staging
-- or development so admins can try the customer screens. Recorded on the batch.
ALTER TABLE normalize_batches ADD COLUMN preview INTEGER NOT NULL DEFAULT 0 CHECK (preview IN (0,1));
