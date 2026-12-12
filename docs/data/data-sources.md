# Data source registry

Status: **Confirmed** (2026-12-12). The registry now lives in the database, not in this file.

Register every source in **Admin → Data operations → Data sources** (`/admin/data-sources`) **before** importing it. Each source records: name, product, owner, how the data was collected, collection date, usage permission, usage notes, refresh cadence and status. Schema: [core-schema.md](core-schema.md).

Rules (enforced in code and in the database):
- New sources start with usage **pending review** and publishing **blocked**.
- Publishing can only be switched on when usage is **approved** (database CHECK constraint).
- The product can't be changed after creation. Archived sources can't start new imports.
- Every create and edit is written to the admin audit log, with the names of the changed fields.
- Record counts shown in the admin come from actual imports, never estimates.

Provenance and licensing decisions are made by the founder outside development (C-22). The registry records the outcome.
