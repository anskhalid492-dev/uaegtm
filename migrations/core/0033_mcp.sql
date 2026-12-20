-- MCP connections for Claude, ChatGPT and other MCP clients (C-90). OAuth clients, grants and token
-- HASHES live in KV (OAUTH_KV, managed by @cloudflare/workers-oauth-provider); these tables keep only
-- what Admin and Settings show and what the audit needs: who connected which workspace with which
-- client, when it was last used, and one row per tool call (ids and counts, never contact values).
-- Additive only. Rollback: DROP TABLE mcp_tool_calls; DROP TABLE mcp_connections.

CREATE TABLE mcp_connections (
  id             TEXT PRIMARY KEY,                     -- mcpc_<uuid>
  grant_id       TEXT NOT NULL UNIQUE,                 -- the OAuth grant (revoking it ends every token)
  user_id        TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  workspace_id   TEXT NOT NULL REFERENCES workspaces (id),
  client_id      TEXT NOT NULL CHECK (length(client_id) BETWEEN 1 AND 500),
  client_name    TEXT NOT NULL CHECK (length(client_name) BETWEEN 1 AND 120),
  client_kind    TEXT NOT NULL CHECK (client_kind IN ('claude', 'chatgpt', 'other')),
  client_domain  TEXT,                                 -- verified domain for metadata-document clients
  scopes         TEXT NOT NULL CHECK (json_valid(scopes) AND json_type(scopes) = 'array'),
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at     TEXT NOT NULL,
  last_used_at   TEXT,
  revoked_at     TEXT,
  revoked_by     TEXT,                                 -- 'customer:<user id>' or 'admin:<email>'
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);
CREATE INDEX mcp_connections_ws ON mcp_connections (workspace_id, status);
CREATE INDEX mcp_connections_user ON mcp_connections (user_id, status);

CREATE TABLE mcp_tool_calls (
  id             TEXT PRIMARY KEY,
  connection_id  TEXT NOT NULL REFERENCES mcp_connections (id) ON DELETE CASCADE,
  workspace_id   TEXT NOT NULL REFERENCES workspaces (id),
  user_id        TEXT NOT NULL,
  tool           TEXT NOT NULL CHECK (length(tool) BETWEEN 1 AND 64),
  category       TEXT NOT NULL CHECK (category IN ('search', 'profile', 'list', 'credits', 'reveal', 'export', 'other')),
  ok             INTEGER NOT NULL CHECK (ok IN (0, 1)),
  error_code     TEXT CHECK (error_code IS NULL OR length(error_code) <= 64),
  credits        INTEGER NOT NULL DEFAULT 0 CHECK (credits >= 0),
  record_count   INTEGER NOT NULL DEFAULT 0 CHECK (record_count >= 0),
  created_at     TEXT NOT NULL
);
CREATE INDEX mcp_tool_calls_at ON mcp_tool_calls (created_at);
CREATE INDEX mcp_tool_calls_ws ON mcp_tool_calls (workspace_id, created_at);
CREATE INDEX mcp_tool_calls_conn ON mcp_tool_calls (connection_id, created_at);
