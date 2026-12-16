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
