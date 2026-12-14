# ADR-0009: Global identity database and cross-database consistency (Phase 3.1)

- Status: **Confirmed** (P3-D9, founder 2026-12-14). Implementation in progress on staging.
- Related: ADR-0007 (credits, unlocks), ADR-0008 (privacy, suppression), [phase-3-architecture.md](../product/phase-3-architecture.md) §13.

## 1. Decision
A separate D1 database, `uaegtm-identity-db` (binding `IDENTITY_DB`, EU, one per environment), holds the identities every product shares:
organisations, people, contact points (emails, phones, WhatsApp numbers), dated relationships, verification events and the identity-matching history. Product databases (`LOCAL_DB` now, `B2B_DB` in 3.7, creator later) hold product records (locations, companies, profiles) that point at global ids, plus their provenance and a **denormalised search table** so customer search never queries the identity database row by row.

## 2. Identity rules
- **Stable ids.** Every organisation, person and contact point gets a random global id (`org_…`, `per_…`, `cp_…`) that never changes. A merge never deletes or renumbers: the losing id points at the winner (`merged_into`), so old references still resolve.
- **Product record ids** stay product-local (`loc_…` in the local DB) and carry the global id they belong to.
- **Contact points are keyed by value**, not by owner: `dedup_key = HMAC(PRIVACY_DEDUP_KEY_n, kind:normalised value)`. This is a separate key from the suppression key (P3-D3). The same phone on a gym and on a B2B company is **one contact point with two links**; that is what makes unlocks and suppressions consistent across products.
- **A shared contact point never merges its owners.** Two businesses sharing a phone, domain or similar name stay separate entities; the shared value only creates a *match candidate* for review (founder amendment 4.3). Automatic links need an exact external identifier (e.g. the same Google place ID or trade licence number + authority) and are always reversible.
- Values are stored encrypted (`AES-GCM`, unique nonce, key versioned, `PRIVACY_ENC_KEY_n`); only the reveal path decrypts.

## 3. Consistency without cross-database transactions
D1 transactions (`batch()`) are atomic **within one database only**. Nothing assumes otherwise. The design:

| Concern | How it's handled |
|---|---|
| **Order of writes** | Identity first, product second, search last. Each step is idempotent and keyed by a deterministic id derived from (source, record key, step), so a retry finds and reuses what an earlier attempt wrote instead of creating a duplicate |
| **Duplicate identity creation** | Contact points: `UNIQUE (dedup_key)` in the identity DB; a concurrent insert loses and re-reads. Organisations created from a source record: `UNIQUE (origin_source_id, origin_record_key)`, so the same source record can't create two organisations, however often it's retried |
| **Failed writes / interrupted workflows** | The import runs as Workflow steps (already exactly-once per chunk). Each chunk records a checkpoint in the product DB **after** its identity writes succeeded; a failed chunk is retried from the start of that chunk and the idempotent keys make the repeat harmless |
| **Partial imports** | Normalised records are written as `status = 'draft'` and never searchable. Publishing is a separate, explicit step that flips a whole import batch to `published` (product DB, one batch per chunk) only after every chunk finished and the suppression check passed. A failed or cancelled import leaves drafts, never customer-visible records |
| **Concurrent updates** | Every mutable row has `version`; updates are compare-and-set (`WHERE version = ?`), the same pattern as data sources and workspaces |
| **Orphaned references** | A product record can briefly point at an identity id whose write was lost (e.g. identity DB restored to an earlier point). A **reconciliation job** (cron + on demand) lists product references whose global id doesn't exist or is merged, re-links merged ones and moves missing ones to the review queue; search rows of affected records are hidden until fixed |
| **Restores** | Each database has its own nightly backup and Time Travel. After restoring one database, the runbook runs reconciliation before reopening anything; suppression keeps its own R2 journal (ADR-0008) and is checked on every read, so a restore can't expose a removed person |
| **Data reconciliation** | Counts and checksums per import batch are stored in both databases; the Data overview shows any mismatch |
| **Idempotent retries** | Deterministic ids + `INSERT … ON CONFLICT DO NOTHING` + re-read, everywhere in the pipeline |

## 4. Unlocks across products (C-43 extended)
- Contact reveals unlock the **contact point**: the `unlocks` table gets the product value `identity` with `record_type = 'contact_point'`, `record_id = cp_…`, `field = 'value'`. The existing primary key `(workspace_id, product, record_type, record_id, field)` makes a second unlock of the same contact point in the same workspace impossible, from any product, even under concurrent reveals (the charge batch fails as a whole and is replayed as "already unlocked").
- Workspace isolation is unchanged: the key starts with `workspace_id`; nothing reads another workspace's unlocks.
- Suppressed contact points stay hidden even if unlocked (privacy guard + `entitledFields`, ADR-0008).
- **Changed values:** a contact point's value never changes in place. A new value is a new contact point, so an unlock covers exactly the value that was paid for. The record shows the new value as locked; the old one stays visible to workspaces that unlocked it until it's marked invalid. This is the default refresh policy (needs your confirmation, see §7).
- Every charge stays in the append-only credit ledger with its idempotency key.

## 5. Search without per-row identity lookups
The product DB keeps `search_locations`: one row per published location with everything search and results need (name, area, emirate, categories, presence flags, masked contact previews, an "any suppressed" flag). It's rebuilt from identity + product data in batches when records change. Suppression is enforced twice: rows of suppressed entities are flagged at write time, and every result page is still checked with one **batched** `checkSubjects` call (one query per page, not per row).

## 6. Capacity and future partitioning
- D1 is limited to 10 GB per database and runs one query at a time per database ([limits](https://developers.cloudflare.com/d1/platform/limits/), checked 2026-12-14). Estimate to be replaced by the 3.2 benchmark: an organisation ≈ 0.5 KB, a contact point ≈ 0.4 KB, a link ≈ 0.2 KB, which suggests roughly 5–8M organisations with their contacts per identity database.
- Partitioning, if needed: identity ids are prefixed and random, so the identity DB can be split by id hash (`IDENTITY_DB_0..n`) behind the same `identity` module without changing product DBs. The 3.2 benchmark measures when.

## 7. Open points for the founder
- Contact value refresh policy (§4, "changed values"): confirm the default.
- When to create the production identity database: only when Phase 3 goes to production.
