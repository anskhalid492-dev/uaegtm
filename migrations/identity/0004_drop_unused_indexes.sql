-- Phase 3.2 (C-50): indexes no query uses (checked with EXPLAIN QUERY PLAN). Each cost one billable
-- write per organisation. Organisation matching happens on product records (indexed there); these come
-- back with the query that needs them (B2B, Phase 3.7).
DROP INDEX organizations_name;
DROP INDEX organizations_domain;
