-- Compact source keys (storage plan D, founder approval 2026-12-16): product and identity databases
-- store a source as the first 8 characters of its id. This index guarantees no two sources share a
-- key; createSource picks a new id if one ever would (src/lib/sources/key.ts).
CREATE UNIQUE INDEX data_sources_key ON data_sources (substr(id, 1, 8));
