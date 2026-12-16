# Phase 3.3: B2B pipeline, throughput, storage and cost (report)

Status: **Measured** on the real D1 engine (local workerd) with synthetic data, and **verified on staging** (2026-12-16). Production unchanged.

## 1. Summary
- **B2B Normalise built** to the approved schema (C-54). It creates contacts and companies (each company once), keeps the kinds of contact information apart (work email, generic company email, personal, direct phone, switchboard), keeps employment history and recycled work emails, and never merges on a name. Real data is refused until L3 is reviewed.
- **Throughput (local engine):** Local Business went from **17 to 319 records/s**, and B2B runs at **319 records/s**. The target was ≥ 100. Writes run in bulk, reads run in parallel, reference data is cached, and chunks hold 250 records, so the number of round trips per chunk no longer depends on its size.
- **Writes:** **17.4 per B2B contact** and **23.1 per local business** to normalise (target ~30). Unchanged rows are skipped at import with no writes.
- **Storage:** **≈ 2.66 KB per B2B contact** before search tables (measured), and **≈ 3.9–4.4 KB** with them (projection). The 600k dataset fits the targets. Around **1M records** the 3 GB intelligence target is reached, so a storage step is needed before then (§5).

## 2. Throughput and round trips (measured)
**Staging (2026-12-16, `54ebea5`, founder-run):** 10,000 synthetic B2B rows normalised in ≈ 1 minute (timed by hand) → **≈ 150–200 records/s**. Panel: 10,000 of 10,000 processed, 10,000 draft contacts, 7,692 companies (exactly the generator's count), 11,269 contact points (10,975 new; the others are fictional phone values already stored by earlier synthetic data), 0 suppressed, 0 skipped, 76 open review groups (exactly the 76 planted shared-domain pairs), nothing merged.

| | Before | After |
|---|---|---|
| Local Business, records/s on the local engine | 17 (chunk 50) | **319** (chunk 250) |
| Local Business, round trips per chunk | ~22, growing with chunk size | **~18, fixed** |
| B2B, records/s on the local engine | — | **319** (chunk 250) |
| B2B, round trips per chunk | — | **8.4** |

What changed:
- Every table's writes for a chunk are one statement over a JSON list: locations and their children, contact points, links, organisations, review groups and pairs.
- Independent reads run in parallel: suppression, existing records, corrections and stored contact points.
- Places and category mappings are cached per isolate for one minute.
- Chunks hold 250 records. A Workflow allows 10,000 steps, so 1.5M records needs about 6,000 chunks plus pauses for search.

On Cloudflare each round trip adds network latency, so staging will be slower than the local engine. With ~18 round trips per 250 records, staging should still be above 100 records/s. This is a projection until it is measured on staging.

## 3. Writes per record (measured)
| | Import | Normalise | Unchanged re-import |
|---|---|---|---|
| B2B contact | 5.2 | **17.4** (11.6 B2B + 5.8 identity) | 0 (skipped at import) |
| Local business | (as before) | **23.1** | 0 |

Re-export with changes: 409 changed rows (title and job changes, recycled emails) → 3,489 writes in total.

## 4. Storage per record (measured, 5,000 synthetic contacts)
| Part | Size |
|---|---|
| Contact row + indexes | 754 B |
| Company row + indexes | 804 B per company |
| Provenance (D1 part) | 463 B |
| Contact points + links (identity) | 822 B |
| **B2B, without search tables** | **≈ 2.66 KB** (≈ 2.84 KB if every contact has its own company, as in the sample) |
| Search tables (not built yet) | ≈ 1.2 KB (projection, by analogy with Local Business) |
| **B2B with search** | **≈ 3.9–4.4 KB** (projection; real descriptions are longer) |
| Local business | 2.85–3.5 KB (measured in Phase 3.2) |
| Staged copies (until publish + reconcile) | ≈ 2.2 KB per B2B row and ≈ 4.2 KB per local row, temporary |

Keyword and technology ids were switched from 52-bit hashes to small sequential numbers. That cut the company row from 1,371 to 804 B, because a company carries ~30 ids.

## 5. Projections (D1; local:B2B mix 2:1 as today; core < 0.1 GB)
| Records | Local | B2B | D1 (persistent) | ≤ 3 GB intelligence? | ≤ 4 GB D1? |
|---|---|---|---|---|---|
| 600k (earlier assumption) | 400k | 200k | 1.9–2.3 GB | Yes | Yes |
| **800k (today: 400k local + 200k people + 200k companies)** | 400k | 400k | **2.0–2.3 GB** (local 1.14–1.4 + people 0.64 + companies 0.26) | Yes (≈ 0.7 GB headroom) | Yes |
| 750k | 500k | 250k | 2.4–2.9 GB | Yes (thin at the top) | Yes |
| 1M | 667k | 333k | 3.2–3.8 GB | **No** | Yes |
| 1.25M | 833k | 417k | 4.0–4.8 GB | No | **No** |
| 1.5M | 1M | 500k | 4.8–5.7 GB | No | No (may pass the 5 GB included: ≈ $0.50/month) |

- **Temporary peaks while importing:** staged copies stay until the batch is published and reconciled. Importing one product at a time keeps the peak within the targets at 600k. Importing all 400k local businesses at once would add ≈ 1.7 GB until published.
- **Before ~900k records**, one of these is needed to stay within 3 GB (none is needed for 600k):
  1. Move provenance attribution rows to private R2. This saves ≈ 0.46 KB per contact and ≈ 0.3 KB per business; to be measured.
  2. Remove staged copies right after Normalise instead of after publish. This lowers the peak but needs a reviewed change to the retention rule.
  3. Accept the higher D1 use. It costs nothing until the 5 GB included, but breaks the 4 GB target.
- **B2B figure (founder, 2026-12-16):** about **200k people and 200k companies** (400k B2B records in total), plus ≈ 400k local businesses: ≈ 800k records. Projections use separate rates: **person ≈ 3.2 KB** (row 754 B + provenance 463 B + contact points/links 822 B + search ≈ 1.2 KB, projection) and **company ≈ 1.3 KB** (row 804 B + search ≈ 0.5 KB, projection), so B2B ≈ 0.64 + 0.26 = **≈ 0.9 GB**. These are the founder's approximate counts; the exact counts will come from in-memory aggregate profiling of the full files (no records kept) and replace them in the final report.
- **What 800k means for the limits:** within the 3 GB intelligence and 4 GB D1 targets, with ≈ 0.7 GB headroom. Staged copies are temporary but large (≈ 0.9 GB for all B2B, ≈ 1.7 GB for all local), so import and publish **one batch at a time** and let the post-publish cleanup run before the next; loading everything at once would pass 3 GB until cleanup. Growth beyond ≈ 1M records needs option 1 or 2 above.

## 6. R2 (projection from measured sizes)
| | Per B2B row | At 400k (200k people + 200k companies) |
|---|---|---|
| Original CSV | 0.87 KB (gzip 0.13 KB) | ≈ 0.35 GB |
| Provenance detail (gzip) | 0.11 KB | ≈ 0.04 GB |

Together with local businesses and monthly backups (Phase 3.2 §8): **≈ 6–8 GB at 800k**, at the top of the 8 GB target (R2 includes 10 GB a month, so no charge); compressing backup files is the first step if it gets close. Compressing backup files is the growth path beyond ~1M records.

## 7. D1 usage per cycle
The first full load of ≈ 800k records costs ≈ 800k × (5 import + ~20 normalise + publish/search ~10) ≈ **28M rows written**, within the 50M included each month. Monthly refreshes write only for changed rows. Reads are ≈ 32 per contact to normalise (≈ 13M for 400k B2B records), far below the 25B included.

## 8. What is verified and what is not
- **Verified (tests, real D1 engine):** throughput, writes, storage, matching, contact kinds, employment history, recycled emails, older files, unchanged re-imports, the refusal of real data, the identity migration upgraded with data present, and the regression guards in the cost test.
- **Verified on staging:** B2B throughput ≈ 150–200 records/s (§2).
- **Not verified yet:**
  - Local Business throughput on staging after the bulk-write change;
  - storage with real files (L3);
  - the size of the search tables (they don't exist yet).
