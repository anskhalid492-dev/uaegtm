# UAEGTM documentation

`CLAUDE.md` (repo root) holds the rules. These docs hold the detail. Each doc states its status: **Confirmed**, **Proposed** or **Draft**.

| Area | Doc | Status |
|---|---|---|
| Roadmap & progress | [roadmap.md](roadmap.md) | Living |
| Decisions | [decisions/register.md](decisions/register.md) · [ADR template](decisions/README.md) | Living |
| Product | [product/requirements.md](product/requirements.md) | Confirmed scope, details Draft |
| Current implementation | [architecture/current-state.md](architecture/current-state.md) | Audit, 2026-12-12 |
| Environments | [architecture/environments.md](architecture/environments.md) | Confirmed, live |
| Search | [architecture/search.md](architecture/search.md) | Principles Confirmed, design Proposed |
| Data platform | [data/data-platform.md](data/data-platform.md) | Principles Confirmed, design Draft |
| Data source registry | [data/data-sources.md](data/data-sources.md) (lives in Admin → Data sources) | Confirmed |
| Core database schema | [data/core-schema.md](data/core-schema.md) | Confirmed |
| Sample data profile | [data/sample-profile-2026-12-12.md](data/sample-profile-2026-12-12.md) | Factual record |
| Billing & payments | [billing/payments.md](billing/payments.md) | Principles Confirmed, providers Proposed |
| Brand & design | [brand/brand.md](brand/brand.md) | Colours Confirmed, system Proposed |
| Security & privacy | [security/security-privacy.md](security/security-privacy.md) | Confirmed requirements |
| Deployment runbook | [operations/deployment.md](operations/deployment.md) | Confirmed |
| Admin access | [operations/admin-access.md](operations/admin-access.md) | Confirmed, live |
| Backup & rollback | [operations/backup-and-rollback.md](operations/backup-and-rollback.md) | Confirmed |
| Secrets & bindings | [operations/secrets-and-bindings.md](operations/secrets-and-bindings.md) | Reviewed 2026-12-12 |
| MCP server (Claude, ChatGPT) | [operations/mcp.md](operations/mcp.md) | Built on staging, off; external connections not yet tested |

## Conventions
- External facts (limits, prices, API behaviour) include a source link and the date checked.
- Docs describe what **is** true. Future plans are labelled Proposed or Draft.
- When code and docs disagree, fix whichever is wrong in the same change.
