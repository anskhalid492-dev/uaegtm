-- Concurrent-download limit per user (C-56/C-57): the lease check counts this user's active
-- downloads on every attempt, so it needs its own index (the workspace one exists since 0019).
CREATE INDEX export_downloads_user_active ON export_downloads (user_id, lease_until) WHERE outcome = 'streaming';
-- Expiry sweep (record id lists are deleted after the re-download window).
CREATE INDEX exports_valid_until ON exports (valid_until) WHERE status <> 'expired';
