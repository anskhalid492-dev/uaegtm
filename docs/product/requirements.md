# Product requirements

Status: scope **Confirmed** (C-08); details **Draft** until designed.

## Products
| Product | Entities | MVP |
|---|---|---|
| B2B Intelligence | People, Companies | Yes |
| Local Business Intelligence | Establishments; Opportunity Finder | Yes (Opportunity Finder v1, expanded gradually) |
| Creator Intelligence | Instagram / TikTok / YouTube creators | No. The architecture must accommodate it |

The three products must feel distinct (own navigation area, own search, own profile templates) while sharing the platform.

## MVP (first commercial release)
| Capability | Notes |
|---|---|
| People Intelligence | Search, filters, profiles; contact fields masked until unlocked |
| Company Intelligence | Search, filters, profiles, people at company |
| Local Business Intelligence | Search by emirate/area/category, profiles |
| Advanced search & filtering | Multi-select, include/exclude, ranges, sort, pagination, accurate counts |
| Individual profiles | Per entity type |
| Saved lists | Per workspace, shareable within the workspace |
| Contact unlocking | Costs credits; logged; no double charge for the same contact in the same workspace (to confirm) |
| Credits & subscriptions | Unified ledger; plans + top-ups |
| CSV exports | Credit-metered, size-limited, generated in the background to R2 |
| Admin panel | Users, workspaces, credits, billing, payment gateways, data, requests |
| Data Import Center | Upload → map columns → validate → stage → review → publish |
| Data quality & verification | Completeness scores, verification status, re-verification jobs |
| Privacy & removal requests | Public request form (Turnstile), verification, suppression |

## Rules
- Only records with appropriate usage permission are published (C-09).
- No fabricated counts, "verified" badges or stats. Every number shown is computed from real data.

## Open
Pricing (O-03), first customer segment (O-04), Arabic at launch (O-05), the exact rule for unlocking the same contact twice.
