# Phase 3.2: storage optimisation proposal

Status: **Proposed** (founder approval needed before implementing; nothing here is built yet).

Target (founder, 2026-12-15): at most **4 GB across all D1 databases** at the maximum foreseeable 1.5M records (5 GB included in Workers Paid, 1 GB kept as safety capacity), with $0 additional charges. That is **≤ 2.6 KB per record, everything included** (search index, identity, provenance, review queue, core).

## What was measured (local, real schema, synthetic data)
SQLite `dbstat` page bytes after the full pipeline (import → normalise + identity → publish), 20,000 synthetic Local Business records, `src/lib/normalize/storage.local.test.ts`. Two variants of the same generator:
- *as generated*: the generator's small pool of fictional phones and names repeated over 20k rows (this is what the 20k staging run measured: 25.6 KB per record on Cloudflare);
- *distinct*: own names and phones per business, unique emails; chains and designed duplicates kept (`generateFitness({ distinct: true })`).

| Part (bytes per business, incl. indexes) | as generated | distinct |
|---|---:|---:|
| Staged copy of the source row (`staged_records`) | 4,269 | 4,269 |
| Per-field provenance (`location_provenance`) | 4,807 | 4,808 |
| Duplicate-review candidates (`match_candidates`) | 10,840 | 3,960 |
| Business record (`locations`) | 1,153 | 1,153 |
| External ids (Place ID, KGMID…) | 283 | 284 |
| Search index (`search_local*`) | ~450 | ~450 |
| Identity: organisations, contact points, links, entity links | ~1,470 | ~1,355 |
| Other (categories, indexes) | ~140 | ~140 |
| **Total (measured: local + identity databases)** | **≈ 23.6 KB** | **≈ 16.6 KB** |
| **At 1.5M records** | ≈ 35 GB | ≈ 25 GB |

### Findings
1. **Staged copies (4.3 KB)** stay in D1 for 30 days after publish (retention). The original file is already kept unchanged in private R2, so they are redundant once a batch is normalised and verified.
2. **Per-field provenance (4.8 KB)**: one JSON object per record holding, for every field, the source column name, a value hash and three status words ("uncertain", "none", "unverified"), repeated in full on every record.
3. **Review candidates grow faster than the data.** Branches of one chain (same name or shared domain) create a candidate for **every pair**: 21,113 of 21,838 candidates in a 3,000-record sample were chain pairs; the most-connected record had 70. A real 40-branch chain gives 780 pairs; a 500-site network ≈ 125,000. This is a design flaw in candidate generation, not only a storage cost (an unusable review queue).
4. **Every row repeats long text ids and timestamps**: 36-character source UUIDs, 28–34-character refs, 24-character ISO timestamps, 64-character hex hashes.
5. Hours (327 B) and social links (162 B) are stored as verbose JSON on each record.

## Proposal (per business, distinct variant)
| Change | Now | After (projected) | What stays | Risk |
|---|---:|---:|---|---|
| **A. Delete staged copies once a batch is normalised and verified** (not 30 days later). Re-normalising reads the original from R2. | 4.27 KB | 0 | Originals in R2 (repeatable imports), checkpoints, import history | Low: retention already deletes them; only the timing changes |
| **B. Per-field provenance to R2.** D1 keeps one compact pointer per record and source (source, job, file, row, observed date, rule version as integers). The per-field detail (column, value hash, legal/personal/verification codes) goes to compressed NDJSON in private R2, one object per batch; the admin record view loads it on demand. | 4.81 KB | ~0.12 KB | Source attribution per record in D1; per-field attribution, corrections and history in R2; corrections table unchanged | Medium: admin record view reads R2 (one Class B op per view) |
| **C. Bounded review candidates.** Chain branches become one *group* per brand (one row per member, not per pair); at most 3 open candidates per record (best scores); decided candidates archived to R2 after 30 days. Never auto-merge (unchanged). | 3.96 KB (grows with n) | ≤ 0.2 KB | Every signal kept; reviewers see a group instead of hundreds of pairs | Medium: changes ADR-0009 candidate generation; needs its own tests |
| **D. Compact rows.** Integer source/job ids via a small dictionary table, integer timestamps, binary hashes, compact hours/social encoding. | ~2.5 KB (locations + identity + ids) | ~1.4 KB | All fields; formats are internal | Medium: migrations with data, tested on real D1 with data |
| E. Search index | 0.45 KB | 0.45 KB | — | — |
| **Total** | **≈ 16.6 KB** | **≈ 2.2–2.4 KB** | | |
| **At 1.5M** | ≈ 25 GB | **≈ 3.3–3.6 GB** (projection) | | |

Optional, if the projection lands above 3.6 GB once measured: create an identity *organisation* for a local business only when it belongs to a chain or links to a B2B company (−0.4 KB per record).

## B2B contacts and companies
There is no B2B normaliser yet: the B2B schema waits on profiling the founder's real B2B sample files (CLAUDE.md §7). Measured row sizes of the identity tables give a **projection only**: a company ≈ 1.0–1.3 KB and a person with two contact points and a role ≈ 1.8–2.2 KB after changes B–D, search index included. These must be measured once B2B normalisation exists; the 2.6 KB per record budget applies to them too.

## Order and measurement
1. A + C first (largest effect, smallest blast radius), measured with `storage.local.test.ts` and the D1 cost test before/after.
2. B, with the admin record view reading R2.
3. D last (row formats), with upgrade tests on real D1 with data (CLAUDE.md table-rebuild rule).
Each step reports measured bytes per record before and after; the full pipeline is re-measured on 20k on staging at the end.

## Not changed
Suppression checks, identity resolution rules (other than candidate grouping), never-auto-merge, encryption of contact values, recovery from R2 originals and the R2 privacy journal, source attribution per record.
