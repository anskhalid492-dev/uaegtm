-- C-144 follow-up: the company profile screenshot showed a test credit price (O-03 prices are test values and
-- are never shown publicly). The badge was removed from the image; record the new file size so downloads and
-- the ZIP check (size must match) stay correct. Bumps the version so cached copies refresh.
UPDATE press_items SET bytes = 265450, version = version + 1, updated_at = '2026-12-26T18:00:00.000Z', updated_by = 'system (C-144 fix)' WHERE id = 'press-company-profile-png' AND source = 'official';
