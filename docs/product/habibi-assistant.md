# Habibi as a sales research assistant (C-79)

**Status:** Confirmed by the founder ("Go ahead", 2026-12-19). Built on staging; not in production.

## How it works
- **One AI call per message**, as before, to the active provider (OpenAI or Gemini).
  - There is no second provider and no fallback, and the existing limits stay as they are.
  - The model returns filters plus a `task` and its arguments: a company or list name as the customer typed it, a new list name, the fields asked about, or the differences for a comparison.
  - The arguments are checked in `src/lib/habibi/interpret.ts`. Unknown values are dropped and reported back to the customer.
- **The server does the work** with fixed tools in `src/lib/habibi/tools.ts`:
  - It runs them as the signed-in customer, in their workspace and with their role.
  - It uses the same search services the search pages use.
  - It has no SQL from the model and no access to unrestricted data.
- **The answer is written by the server** from the tools' results, never from the model's wording. Every count and fact in the cards comes from the database.
- **Data sent to the provider is unchanged:**
  - Sent: the message, the recent conversation (words only, never the cards), the current filters and the allowed values.
  - Never sent: records, names, contact values, counts, list contents or selections.

## Capabilities
| Capability | What the server does | Changes filters? |
|---|---|---|
| Multi-condition search | Job titles (any of 5), seniority, function, location, industry, size, employer headcount (People), ranges and "has" filters. Every value is validated; anything left out is listed as "Not applied" | Yes |
| Search explanation | "Applied" card built from the filters really applied, plus the real count | — |
| Suggestions | Up to 4 optional filters taken from the current results' real breakdown. Each is applied only when clicked | On click |
| Lookalike companies | Finds the company by name and asks if there are several matches. Same industry and headquarters emirate (exact), size band ±1 (approximate). Described as rule-based, not a trained model | Yes |
| Company research | Facts from the company record only. Missing fields are named and contact values are never shown | No |
| List analysis | Breakdowns by emirate, industry, seniority, size and title, completeness of each field, records that are no longer available, and shared domains | No |
| Data gaps | Missing counts in the current search (total minus records that have the field). A field catalogue says what can be filtered, what is only stored, what is only a source claim, and what doesn't exist | Yes |
| Comparison | Counts and breakdowns for both segments. Overlap is counted exactly, or is 0 when the segments ask for different values of a single-value field | Yes (segment A) |
| List management | Create, rename, add selected and show lists. Changes are **proposed**, then run through the existing list actions after the customer clicks Confirm. Duplicates are prevented, and permissions are checked twice: in the tool and by the list service | No |
| Export preparation | Count, columns, the fields that need credits and how to export. It never exports, reveals, reserves or charges | No |

## Not built (needs new data or approval)
- **External company research** (web sources, news): needs source attribution and approval.
- **Technologies, funding, hiring and intent:** UAEGTM has no such data.
- **Our own email verification:** proposed separately (P-21). Until then, only the source's claim exists.
- **Removing records from a list by talking to Habibi:** use the list page for now.
- **Overlap between segments with different keywords:** reported as "not calculated".
- **No migrations.**
