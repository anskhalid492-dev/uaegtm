-- Keywords in name order (Phase 3.2, 2026-12-15, founder approval of the keyword fix).
--
-- search_local_terms held (term, doc): a keyword search had to collect up to 10,000 matches and sort
-- them by name to show the first page (30–46k rows read per search, the main load on the database).
-- search_local_words holds (term, sort_key, doc), so the businesses with one exact word come out of
-- the index already in name order and a page reads about as many rows as it shows.
--
-- Small databases (staging, production) are filled here from the keyword list each business row
-- already stores (search_local.terms). The 1M-row benchmark database is skipped by the size check and
-- rebuilt in chunks by the benchmark workflow ("Rebuild keyword index"): one statement that large
-- could exceed D1's per-query time limit and fail the deploy.

CREATE TABLE search_local_words (
  term     TEXT NOT NULL,
  sort_key TEXT NOT NULL,
  doc      INTEGER NOT NULL,
  PRIMARY KEY (term, sort_key, doc)
) WITHOUT ROWID;

INSERT OR IGNORE INTO search_local_words (term, sort_key, doc)
  SELECT j.value, s.sort_key, s.doc FROM search_local s, json_each(s.terms) j
  WHERE (SELECT COUNT(*) FROM (SELECT 1 FROM search_local LIMIT 100001)) <= 100000;

DROP TABLE search_local_terms;
