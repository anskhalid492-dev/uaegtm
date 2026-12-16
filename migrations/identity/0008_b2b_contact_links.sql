-- Contact information kinds for B2B (C-54): links can belong to a professional contact
-- ('contact', b2b:ct_…) or a B2B company ('company', b2b:co_…), and say what kind of value it is
-- for that owner, so a company switchboard is never shown as someone's direct phone and a generic
-- company address never as someone's own email:
--   work_email     an individual's work address
--   generic_email  a role address (info@, sales@ …) of the company
--   direct_phone   a person's own number, when a source gives one
--   switchboard    the company's main number
--   shared         one value used by several businesses (a review signal)
-- SQLite can't change a CHECK in place: contact_links is rebuilt (no table references it).

CREATE TABLE contact_links_v3 (
  contact_point_id  TEXT NOT NULL REFERENCES contact_points(id),
  owner_type        TEXT NOT NULL CHECK (owner_type IN ('organization','person','location','contact','company')),
  owner_ref         TEXT NOT NULL,
  role              TEXT NOT NULL DEFAULT 'main' CHECK (role IN ('main','branch','website','personal','other','work_email','generic_email','direct_phone','switchboard','shared')),
  source_id         TEXT NOT NULL,
  source_record_key TEXT NOT NULL,
  valid_from        TEXT,
  valid_to          TEXT,
  created_at        TEXT NOT NULL,
  PRIMARY KEY (contact_point_id, owner_type, owner_ref, role)
) WITHOUT ROWID;
INSERT INTO contact_links_v3 SELECT contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, valid_from, valid_to, created_at FROM contact_links;
DROP TABLE contact_links;
ALTER TABLE contact_links_v3 RENAME TO contact_links;
CREATE INDEX contact_links_owner ON contact_links (owner_ref);

-- Review groups for B2B contacts and companies (shared work email = possibly recycled address,
-- shared LinkedIn profile with a different name, shared domain or switchboard between companies).
-- No table references match_groups (members carry the group id without a foreign key).
CREATE TABLE match_groups_v2 (
  id          TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('organization','person','location','contact','company')),
  signal      TEXT NOT NULL CHECK (signal IN ('same_name','shared_domain','shared_phone','shared_email','shared_whatsapp','shared_linkedin')),
  members     INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','decided')),
  decision    TEXT CHECK (decision IS NULL OR decision IN ('not_related','branch')),
  head_ref    TEXT,
  decided_by  TEXT,
  decided_at  TEXT,
  reason      TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  CHECK (status = 'open' OR (decision IS NOT NULL AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND reason IS NOT NULL))
);
INSERT INTO match_groups_v2 SELECT id, entity_type, signal, members, status, decision, head_ref, decided_by, decided_at, reason, created_at, updated_at FROM match_groups;
DROP TABLE match_groups;
ALTER TABLE match_groups_v2 RENAME TO match_groups;
CREATE INDEX match_groups_review ON match_groups (status, members);
