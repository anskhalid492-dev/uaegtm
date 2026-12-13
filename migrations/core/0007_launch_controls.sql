-- Launch controls (C-39). The controls themselves live in app_settings (key 'launch_controls').
-- customer_access: email addresses allowed in during private beta / invitation-only registration.
-- Admins add rows now (source 'admin'); Phase 2.3 workspace invitations add rows with source
-- 'invitation' and their invitation id, so there is one access check, not two.
CREATE TABLE customer_access (
  email         TEXT PRIMARY KEY CHECK (email = lower(trim(email)) AND email LIKE '%_@_%'),
  source        TEXT NOT NULL CHECK (source IN ('admin', 'invitation')),
  invitation_id TEXT,
  note          TEXT,
  granted_at    TEXT NOT NULL,
  granted_by    TEXT NOT NULL
);
