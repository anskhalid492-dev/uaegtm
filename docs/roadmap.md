# Roadmap & progress tracker

Last updated: 2026-12-12 · Legend: ✅ done · 🟡 in progress · ⬜ not started · ⏸ blocked

## Phase 0: Foundation
| # | Item | Status | Notes |
|---|---|---|---|
| 0.1 | Domain on Cloudflare DNS (moved from Hostinger) | ✅ | `uaegtm.com`, `www` |
| 0.2 | Next.js 16 + OpenNext on Workers; deploy on push to `main` | ✅ | Workers Builds |
| 0.3 | Bindings: D1, KV, R2 (EU), Queues + DLQ (EU), Turnstile, Resend | ✅ | Verified via `/api/health`, 2026-12-12 |
| 0.4 | CLAUDE.md, docs structure, decision register, roadmap | ✅ | This change |
| 0.5 | Audit of the existing implementation | ✅ | [current-state.md](architecture/current-state.md) |

## Phase 1A: Environments & safety ✅ (2026-12-12) · Phase 1B: Data platform & admin (next)
| # | Item | Status | Notes |
|---|---|---|---|
| 1.1 | Staging Worker + staging D1/KV/R2/Queues (EU); dev resources for Previews | ✅ | C-19; staging deep health all ok |
| 1.2 | Environment-scoped migrations + build guard | ✅ | C-20; 10 guard tests |
| 1.3 | Lock down `/api/health`; fix landing-page claims | ✅ | C-21 |
| 1.4 | Vitest + lint + typecheck gate every build; GitHub Actions CI (checks only) | ✅ | 30 tests |
| 1.4a | Backup & rollback runbook; secrets/bindings review | ✅ | docs/operations |
| 1.4b | Verify a development Preview end-to-end | ✅ | `dev-smoke` preview: env=development, dev D1/KV/R2/Queue, all checks ok |
| 1.4c | Upgrade to Workers Paid | ⬜ | Before full data import (C-23) |
| 1.5 | Review founder's sample files → data profile report | ✅ | [profile](data/sample-profile-2026-12-12.md) |
| 1.6 | Source registry with a per-source publish-permission flag (blocks publishing until set) | ⬜ | C-22 |
| 1.7 | Schema design (core, b2b, local) from real samples → ADR | ⬜ | After 1.5 |
| 1.8 | Import pipeline v1 (raw → staging → normalized) on **staging** | ⬜ | |
| 1.9 | Dedup / entity resolution v1 | ⬜ | |
| 1.10 | Search service layer + benchmark on the real dataset (staging) | ⬜ | C-07 |

## Phase 1B: Data platform & admin (in progress)
| # | Milestone | Status | Notes |
|---|---|---|---|
| 1B.1 | Dev preview verification, admin authentication, admin application foundation | ✅ | Staging (Access) and production (password + authenticator, C-29) both verified by the founder 2026-12-12, incl. System health checks |
| 1B.2 | Core data-operations schema, data sources, import job architecture | ✅ | Verified on staging (founder) and production (build `be5654b`, migration 0002 applied, admin secrets survived deploy). Admin: Data sources, Background jobs, Audit logs, Geographic management |
| 1B.3 | File uploads, file analysis, column mapping | ✅ | Verified on staging by the founder (mapping saved); promoted to production (`7ef9528`) |
| 1B.4 | Profiling, validation, preview, async import processing | 🔄 | Built and tested (C-32, ADR-0003): 136 tests; full flow verified in Chrome on a local Worker with Workflows (34 local + 70 B2B records staged, re-import detected as unchanged). Staging import verified by the founder (error report). Records view + audited CSV export added. Awaiting final staging check |
| 1B.5 | Import reports, backup management, security review, automated testing | 🟡 | Code on staging. Waiting: backup token, account ID and drill DBs from founder, then a live backup + drill on staging. [Security review](security/review-2026-12-13.md); Turnstile rotation before launch |

## Phase 2: Core platform
Auth, workspaces and roles; admin panel shell; credits ledger; billing core + first provider adapter (test mode); privacy/removal request flow; audit logging; design system v1.

## Phase 3: Intelligence MVP
People, Companies and Local Business search with advanced filters and counts; profiles; saved lists; contact unlocking; CSV export; Data Import Center UI; data quality and verification management; email verification provider; Opportunity Finder v1.

## Phase 4: Commercial launch
Second payment provider; pricing pages; transactional emails; marketing site; load and security review; explicit go-live approval for payments.

## Phase 5: Creator Intelligence
Data source decision (O-06), schema, discovery UI.

## Phase 6: Scale
Search engine migration if benchmarks require it; Opportunity Finder advanced signals; CRM integrations; Arabic UI.

## Change log
- 2026-12-12: Foundation docs created; Phase 0 complete; Phase 1 proposed.
- 2026-12-12: Sample files profiled (1.5).
- 2026-12-12: Phase 1B.1: admin foundation + Cloudflare Access (staging private).
- 2026-12-12: Production admin sign-in switched to password + authenticator (C-29); staging stays on Access. Phase 1B.1 complete.
- 2026-12-12: Phase 1B.2 complete: core DB (C-30), data sources, import job engine, audit log.
- 2026-12-12: Phase 1B.3 built: Import Center uploads, analysis, mapping, templates (C-31). Verified and promoted.
- 2026-12-12: Workers Paid activated; 6 product D1 databases created. Phase 1B.4 built: profiling, validation, preview, Workflow-based import, reports (C-32).
- 2026-12-12: Phase 1A closed (incl. dev preview verified via build stamp). Phase 1A complete: staging + dev environments, build guard, private deep health, tests/CI, backup & rollback runbook.
