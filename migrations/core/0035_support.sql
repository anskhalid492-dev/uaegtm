-- Support requests (founder, 2026-12-20): customers open a request from their workspace, UAEGTM replies
-- in Admin → Support, both sides see the conversation and its status.
-- - support_tickets: one per request. `number` is the human reference (#1001, #1002…), assigned in the
--   same statement as the insert so two requests never share one.
-- - support_messages: the conversation. `internal = 1` marks an admin-only note; customers never see it.
-- - support_attachments: images and PDFs stored in PRIVATE R2 under support/<ticket>/…; only the
--   ticket's allowed workspace members and admins can open them (never public URLs).
-- Visibility (enforced in src/lib/support/service.ts): the requester sees their own requests; workspace
-- owners and admins (permission support.view_all) see all of the workspace's requests.

CREATE TABLE support_tickets (
  id              TEXT PRIMARY KEY CHECK (id GLOB 'tkt_*'),
  number          INTEGER NOT NULL UNIQUE CHECK (number > 1000),
  workspace_id    TEXT NOT NULL REFERENCES workspaces (id),
  requester_id    TEXT NOT NULL,
  subject         TEXT NOT NULL CHECK (length(subject) BETWEEN 3 AND 150),
  category        TEXT NOT NULL CHECK (category IN ('question','data','billing','technical','account','privacy','other')),
  priority        TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','waiting_on_customer','resolved')),
  assigned_to     TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  last_customer_at TEXT,
  last_admin_at   TEXT,
  resolved_at     TEXT
);
CREATE INDEX support_tickets_workspace ON support_tickets (workspace_id, updated_at DESC);
CREATE INDEX support_tickets_requester ON support_tickets (requester_id, created_at DESC);
CREATE INDEX support_tickets_status ON support_tickets (status, updated_at DESC);

CREATE TABLE support_messages (
  id           TEXT PRIMARY KEY CHECK (id GLOB 'tkm_*'),
  ticket_id    TEXT NOT NULL REFERENCES support_tickets (id),
  author_type  TEXT NOT NULL CHECK (author_type IN ('customer','admin')),
  author_id    TEXT NOT NULL,          -- customer user id, or the admin's email
  body         TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 10000),
  internal     INTEGER NOT NULL DEFAULT 0 CHECK (internal IN (0,1) AND (internal = 0 OR author_type = 'admin')),
  created_at   TEXT NOT NULL
);
CREATE INDEX support_messages_ticket ON support_messages (ticket_id, created_at);

CREATE TABLE support_attachments (
  id          TEXT PRIMARY KEY CHECK (id GLOB 'tka_*'),
  ticket_id   TEXT NOT NULL REFERENCES support_tickets (id),
  message_id  TEXT NOT NULL REFERENCES support_messages (id),
  r2_key      TEXT NOT NULL UNIQUE CHECK (r2_key GLOB 'support/*'),
  file_name   TEXT NOT NULL CHECK (length(file_name) BETWEEN 1 AND 120),
  mime        TEXT NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp','application/pdf')),
  bytes       INTEGER NOT NULL CHECK (bytes BETWEEN 1 AND 10485760),
  created_at  TEXT NOT NULL
);
CREATE INDEX support_attachments_message ON support_attachments (message_id);
