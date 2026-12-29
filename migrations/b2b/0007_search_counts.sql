-- Exact running totals for B2B search (C-156, founder 2026-12-29: "show leads count, not dummy").
-- One row per (table, column, value) with the number of VISIBLE search rows, plus a total row
-- (col = '', val = ''). NULL values are stored as val = '' (no stored facet value is ever ''; the
-- publisher writes NULL for empty). Kept exact by triggers on every insert, delete and change of a
-- counted column or of visible, so it can never drift from the rows themselves; publishing's upsert
-- (ON CONFLICT DO UPDATE) fires the UPDATE trigger. The triggers use upserts, not INSERT OR IGNORE:
-- inside a trigger, SQLite applies the outer statement's conflict policy instead of OR IGNORE. Reconciliation recomputes and compares nightly.

CREATE TABLE search_counts (
  tbl TEXT NOT NULL CHECK (tbl IN ('people', 'companies')),
  col TEXT NOT NULL,
  val TEXT NOT NULL,
  n   INTEGER NOT NULL,
  PRIMARY KEY (tbl, col, val)
) WITHOUT ROWID;


CREATE TRIGGER search_people_count_insert AFTER INSERT ON search_people WHEN NEW.visible = 1
BEGIN
  INSERT INTO search_counts (tbl, col, val, n) VALUES ('people', '', '', 1), ('people', 'seniority', ifnull(NEW.seniority, ''), 1), ('people', 'function', ifnull(NEW.function, ''), 1), ('people', 'emirate', ifnull(NEW.emirate, ''), 1), ('people', 'industry', ifnull(NEW.industry, ''), 1), ('people', 'size_band', ifnull(NEW.size_band, ''), 1) ON CONFLICT (tbl, col, val) DO UPDATE SET n = n + 1;
END;

CREATE TRIGGER search_people_count_delete AFTER DELETE ON search_people WHEN OLD.visible = 1
BEGIN
  UPDATE search_counts SET n = n - 1 WHERE tbl = 'people' AND ((col = '' AND val = '') OR (col = 'seniority' AND val = ifnull(OLD.seniority, '')) OR (col = 'function' AND val = ifnull(OLD.function, '')) OR (col = 'emirate' AND val = ifnull(OLD.emirate, '')) OR (col = 'industry' AND val = ifnull(OLD.industry, '')) OR (col = 'size_band' AND val = ifnull(OLD.size_band, '')));
END;

CREATE TRIGGER search_people_count_update AFTER UPDATE OF visible, seniority, function, emirate, industry, size_band ON search_people
WHEN OLD.visible IS NOT NEW.visible OR OLD.seniority IS NOT NEW.seniority OR OLD.function IS NOT NEW.function OR OLD.emirate IS NOT NEW.emirate OR OLD.industry IS NOT NEW.industry OR OLD.size_band IS NOT NEW.size_band
BEGIN
  UPDATE search_counts SET n = n - 1 WHERE OLD.visible = 1 AND tbl = 'people' AND ((col = '' AND val = '') OR (col = 'seniority' AND val = ifnull(OLD.seniority, '')) OR (col = 'function' AND val = ifnull(OLD.function, '')) OR (col = 'emirate' AND val = ifnull(OLD.emirate, '')) OR (col = 'industry' AND val = ifnull(OLD.industry, '')) OR (col = 'size_band' AND val = ifnull(OLD.size_band, '')));
  INSERT INTO search_counts (tbl, col, val, n) SELECT * FROM (VALUES ('people', '', '', 1), ('people', 'seniority', ifnull(NEW.seniority, ''), 1), ('people', 'function', ifnull(NEW.function, ''), 1), ('people', 'emirate', ifnull(NEW.emirate, ''), 1), ('people', 'industry', ifnull(NEW.industry, ''), 1), ('people', 'size_band', ifnull(NEW.size_band, ''), 1)) WHERE NEW.visible = 1 ON CONFLICT (tbl, col, val) DO UPDATE SET n = n + 1;
END;


-- Backfill from the rows already published.
INSERT INTO search_counts (tbl, col, val, n) SELECT 'people', '', '', COUNT(*) FROM search_people WHERE visible = 1;
INSERT INTO search_counts (tbl, col, val, n) SELECT 'people', 'seniority', ifnull(seniority, ''), COUNT(*) FROM search_people WHERE visible = 1 GROUP BY ifnull(seniority, '');
INSERT INTO search_counts (tbl, col, val, n) SELECT 'people', 'function', ifnull(function, ''), COUNT(*) FROM search_people WHERE visible = 1 GROUP BY ifnull(function, '');
INSERT INTO search_counts (tbl, col, val, n) SELECT 'people', 'emirate', ifnull(emirate, ''), COUNT(*) FROM search_people WHERE visible = 1 GROUP BY ifnull(emirate, '');
INSERT INTO search_counts (tbl, col, val, n) SELECT 'people', 'industry', ifnull(industry, ''), COUNT(*) FROM search_people WHERE visible = 1 GROUP BY ifnull(industry, '');
INSERT INTO search_counts (tbl, col, val, n) SELECT 'people', 'size_band', ifnull(size_band, ''), COUNT(*) FROM search_people WHERE visible = 1 GROUP BY ifnull(size_band, '');

CREATE TRIGGER search_companies_count_insert AFTER INSERT ON search_companies WHEN NEW.visible = 1
BEGIN
  INSERT INTO search_counts (tbl, col, val, n) VALUES ('companies', '', '', 1), ('companies', 'industry', ifnull(NEW.industry, ''), 1), ('companies', 'size_band', ifnull(NEW.size_band, ''), 1), ('companies', 'hq_emirate', ifnull(NEW.hq_emirate, ''), 1), ('companies', 'hq_country', ifnull(NEW.hq_country, ''), 1) ON CONFLICT (tbl, col, val) DO UPDATE SET n = n + 1;
END;

CREATE TRIGGER search_companies_count_delete AFTER DELETE ON search_companies WHEN OLD.visible = 1
BEGIN
  UPDATE search_counts SET n = n - 1 WHERE tbl = 'companies' AND ((col = '' AND val = '') OR (col = 'industry' AND val = ifnull(OLD.industry, '')) OR (col = 'size_band' AND val = ifnull(OLD.size_band, '')) OR (col = 'hq_emirate' AND val = ifnull(OLD.hq_emirate, '')) OR (col = 'hq_country' AND val = ifnull(OLD.hq_country, '')));
END;

CREATE TRIGGER search_companies_count_update AFTER UPDATE OF visible, industry, size_band, hq_emirate, hq_country ON search_companies
WHEN OLD.visible IS NOT NEW.visible OR OLD.industry IS NOT NEW.industry OR OLD.size_band IS NOT NEW.size_band OR OLD.hq_emirate IS NOT NEW.hq_emirate OR OLD.hq_country IS NOT NEW.hq_country
BEGIN
  UPDATE search_counts SET n = n - 1 WHERE OLD.visible = 1 AND tbl = 'companies' AND ((col = '' AND val = '') OR (col = 'industry' AND val = ifnull(OLD.industry, '')) OR (col = 'size_band' AND val = ifnull(OLD.size_band, '')) OR (col = 'hq_emirate' AND val = ifnull(OLD.hq_emirate, '')) OR (col = 'hq_country' AND val = ifnull(OLD.hq_country, '')));
  INSERT INTO search_counts (tbl, col, val, n) SELECT * FROM (VALUES ('companies', '', '', 1), ('companies', 'industry', ifnull(NEW.industry, ''), 1), ('companies', 'size_band', ifnull(NEW.size_band, ''), 1), ('companies', 'hq_emirate', ifnull(NEW.hq_emirate, ''), 1), ('companies', 'hq_country', ifnull(NEW.hq_country, ''), 1)) WHERE NEW.visible = 1 ON CONFLICT (tbl, col, val) DO UPDATE SET n = n + 1;
END;


-- Backfill from the rows already published.
INSERT INTO search_counts (tbl, col, val, n) SELECT 'companies', '', '', COUNT(*) FROM search_companies WHERE visible = 1;
INSERT INTO search_counts (tbl, col, val, n) SELECT 'companies', 'industry', ifnull(industry, ''), COUNT(*) FROM search_companies WHERE visible = 1 GROUP BY ifnull(industry, '');
INSERT INTO search_counts (tbl, col, val, n) SELECT 'companies', 'size_band', ifnull(size_band, ''), COUNT(*) FROM search_companies WHERE visible = 1 GROUP BY ifnull(size_band, '');
INSERT INTO search_counts (tbl, col, val, n) SELECT 'companies', 'hq_emirate', ifnull(hq_emirate, ''), COUNT(*) FROM search_companies WHERE visible = 1 GROUP BY ifnull(hq_emirate, '');
INSERT INTO search_counts (tbl, col, val, n) SELECT 'companies', 'hq_country', ifnull(hq_country, ''), COUNT(*) FROM search_companies WHERE visible = 1 GROUP BY ifnull(hq_country, '');
