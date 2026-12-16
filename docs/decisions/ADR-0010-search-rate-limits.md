# ADR-0010: Strict shared search rate limits with Durable Objects

- **Status:** Proposed. Implemented on staging (founder approval C-51, 2026-12-16, subject to this usage assessment); production after approval.
- **Date:** 2026-12-16

## Problem

The protections (Phase 3.2) used an exact count per Worker instance plus the Workers Rate Limiting binding. On staging, after the Worker was placed near its data, 60 simultaneous searches from one user were **all** let through (limit 40 per 10 s): they landed on many fresh instances, each counting only its own, and the binding is approximate.

## Native rate limiting compared (checked 2026-12-16)

[Rate Limiting binding docs](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/): counts are per Cloudflare location, approximate and eventually consistent; requests can exceed the limit while counts sync; periods 10 or 60 s only. Cloudflare recommends Durable Objects where a strict limit is needed. No charge is listed. **Kept** as an extra layer (free, cheap), not relied on.

## Decision

- **One Durable Object per workspace** (`idFromName("ws:<id>")`): no global bottleneck. It counts the workspace and each member for the current 10-second window.
- **Memory only.** No storage reads or writes, no alarms, no timers. With no pending work an object hibernates about 10 s after its last request and its state is discarded ([lifecycle docs](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)), which is when the window's counts stop mattering (automatic expiry). Hibernated objects are not billed.
- **Leases.** An instance takes up to `lease` units per request (default 4) and spends them locally; requests on one instance that need units at the same moment share one object request. Units granted in a window never exceed the limit across all instances; unspent units expire with the window (only ever stricter).
- **Costs.** Results and profiles cost 1 unit, counts cost `countsCost` (default 2). This bounds expensive work per user: at most 20 counts start per 10 s per member (with ≤ 1 s each, about 2 at once). Per-isolate concurrency caps for counts stay (protect.ts).
- **Configurable** via the `SEARCH_LIMITS` variable (`userPer10s`, `workspacePer10s`, `countsCost`, `lease`), clamped to safe bounds.
- **Failure:** if an object can't be reached, the per-instance limits and the binding still apply and the error is logged; the limiter itself never takes search down. Customers see the existing friendly "slow down" state (429 with retry-after).
- **Monitoring:** Durable Object requests (required: unreadable pauses benchmark work) and duration (reported; field confirmed on first read) are part of the account-wide usage check with the 20% margin.

## Usage assessment (projections, not measurements)

Allowances on Workers Paid ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), checked 2026-12-16): 1M requests/month, then $0.15 per million; 400,000 GB-s duration, then $12.50 per million GB-s; SQLite storage not used here.

Assumption: an active user makes ~150 search operations (results + counts + profiles) per working day, 22 days a month.

| Active users | Search operations / month | Object requests / month (lease 4 … 1 per op) | Duration (≤ 50 ms active per request, 128 MB) | Charge |
|---|---|---|---|---|
| 100 | 330k | ~110k … 330k | ≤ 2,100 GB-s | $0 |
| 300 | 1.0M | ~330k … 1.0M | ≤ 6,400 GB-s | $0 (upper end at the allowance) |
| 1,000 | 3.3M | ~1.1M … 3.3M | ≤ 21,000 GB-s | ≤ $0.35/month |

If real usage approaches 80% of the request allowance, the lease size can be raised (fewer requests, same strictness) before any charge. To be measured on staging and in the first weeks after launch.

## Verification

Unit tests (`src/lib/search/limiter.test.ts`): 12 simulated instances, one user, 60 searches at once → exactly 40 allowed; workspace limit across members and instances; workspaces separate; counts cost more; refused operations consume nothing; no carry-over between windows; unreachable object doesn't block search. On staging: the search test's rate-limit check (60 simultaneous searches from one user) must show at least 20 blocked.
