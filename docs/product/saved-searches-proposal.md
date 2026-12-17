# Saved searches: backend proposal

Status: **Proposed** (C-68 point 3). Not part of W4. Nothing is built; W4 keeps URL-based filters only and shows no Save search control.

## What it would do

A workspace member saves the current filters of People, Company or Local business search under a name, finds them again in a list, reopens them (the search runs again on current data), renames and deletes them. A saved search is private to its creator or shared with the whole workspace.

## Data (core database, migration `00NN_saved_searches.sql`)

| Column | Notes |
|---|---|
| `id` | `ss_<24 hex>` |
| `workspace_id` | Owning workspace; every read and write checks access through `authorize()` |
| `created_by` | User id |
| `product` | `b2b_people` · `b2b_companies` · `local` |
| `name` | 1–80 characters, unique per workspace + creator + product among non-deleted rows |
| `visibility` | `private` · `workspace` |
| `criteria` | JSON of the **normalised** filter object (the same shape the search service accepts), never raw URL text; at most 4 KB |
| `criteria_version` | Filter schema version, so old saves can be read or flagged after filters change |
| `created_at`, `updated_at`, `deleted_at` | Soft delete (user-owned data, CLAUDE.md §5) |

No result rows, counts or record ids are stored: reopening always runs the search again, so suppression, publication and permission rules apply as of that moment. No personal data beyond the user id.

## Server rules

- New actions behind the existing `POST /api/app/actions` (same origin, session, launch controls): `saved_search.create`, `.rename`, `.set_visibility`, `.delete`. Reads in the search pages' server components.
- Criteria validated with the same parsers the search API uses (`peopleQueryFromParams` and friends); unknown fields dropped; size and count limits (e.g. 100 saved searches per workspace).
- Private: only the creator sees and changes it. Workspace: every member can open it; only the creator, owners and admins can rename, re-share or delete it.
- Workspace suspension and launch controls apply as for every customer action. Deleting a workspace deletes its saved searches.
- Workspace activity entries for create, rename, share and delete (ids and names only).

## Interface (after approval)

Save search in the search toolbar (name + private/workspace), a Saved searches menu or page, open, rename, delete with confirmation. A saved search whose filters no longer exist opens with those filters dropped and a notice.

## Not included

Alerts or scheduled re-runs, "new since last run" counts, sharing outside the workspace, and admin access to customers' saved searches. Each would need its own decision.

## Effort and cost

One migration, one service module with tests (validation, authorization, limits), four actions, one page section. Cost: a few rows per workspace; no extra reads on search.

## Decisions needed

1. Approve the model (private + workspace sharing, soft delete, criteria stored normalised)?
2. Limits: 100 per workspace?
3. When: after W4, as its own change?
