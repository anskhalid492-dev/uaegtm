# Environments

Status: **Proposed** (P-04). Requirement C-04: environments must exist before real data is imported.

## Proposal
| Environment | Worker | Branch | Resources | Data |
|---|---|---|---|---|
| Production | `uaegtm` | `main` | `uaegtm-db` (core), future `uaegtm-b2b`, `uaegtm-local`; `uaegtm-kv`; `uaegtm-files`; `uaegtm-jobs` | Real, published |
| Staging | `uaegtm-staging` (Wrangler env `staging`) | `staging` | `uaegtm-staging-*` copies of every resource (EU) | Real samples for imports and benchmarks; never customer-facing |
| Development | Worker Previews of `uaegtm-staging` (per branch) | feature branches | Bound to `uaegtm-dev-*` resources | Small anonymized or synthetic **test fixtures only**, clearly marked as such, never published |

## Why
- Cloudflare Worker Previews give each branch its own URL and configuration, **but a Preview bound to the same KV/D1/R2 as production shares its data**. Previews must be pointed at non-production resources explicitly.
  Source: developers.cloudflare.com/workers/previews/resources (checked 2026-12-12).
- Staging needs real-sized data for benchmarks (C-07), so it has its own databases.

## Rules
- No environment except production ever binds production resources.
- Migrations run per environment, from that environment's build only.
- Secrets are set separately per environment; staging/dev use payment-provider **test** keys only.
- Promote by merging `staging` → `main`; never deploy production by hand.

## Founder steps (when approved)
Creating the staging resources in the dashboard: one step at a time, same as for production.
