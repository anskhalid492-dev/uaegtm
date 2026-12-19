# Lead management on Lists: technical proposal

**Status:** Proposed (P-22, 2026-12-19). Nothing is built until the founder approves it.

**Scope:** a lightweight layer on top of Lists covering status, owner, notes, follow-up dates, a pipeline board and Habibi actions.

**Out of scope:** email, sequences, calling, WhatsApp, SMS, automation and any CRM contact database (brief §11).

## 1. What exists today (inspected)

| Area | Current design | What it means for leads |
|---|---|---|
| Lists | `lists` and `list_items` (core 0018/0024) | Items are references only (`b2b:ct_…`, `b2b:co_…`, `local:loc_…`), never copies |
| List visibility | Private lists are seen by their creator only; workspace lists by every member | Lead visibility has to respect this |
| Record identity | One `entity_ref` string per record, the same in every list | A natural workspace-level key for a lead |
| Workspaces and roles | owner / admin / member; `authorize(core, actor, ws, permission)` | Everyone with `lists.manage` (all three roles) can work on lists |
| Activity log | `workspace_events` (id, workspace, actor, action, target, detail JSON) | Indexed only by (workspace, time), so per-lead history needs one more index |
| Habibi | Tools propose, the user confirms, and the confirm card calls `/api/app/actions` (C-79) | Lead changes use the same path, so Habibi never writes to the database itself |
| Availability | `resolveRefs` + the privacy guard hide deleted, suppressed or unpublished records | Leads display through the same check |

## 2. Schema: why one table isn't enough

One table can hold one tracking row per workspace and record. It can't hold notes that each have an author, an edit time, and their own edit and delete rights. The smallest safe design is **two new tables and one new index**. History reuses the existing activity log; there is no third table.

**Migration `core/0028_leads.sql`:**

```sql
CREATE TABLE leads (
  id            TEXT PRIMARY KEY CHECK (id GLOB 'lead_*'),
  workspace_id  TEXT NOT NULL REFERENCES workspaces(id),
  entity_ref    TEXT NOT NULL CHECK (entity_ref GLOB 'b2b:ct_*' OR entity_ref GLOB 'b2b:co_*' OR entity_ref GLOB 'local:loc_*'),
  status        TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','replied','meeting','won','lost')),
  owner_id      TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  follow_up_on  TEXT CHECK (follow_up_on IS NULL OR follow_up_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  version       INTEGER NOT NULL DEFAULT 1,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE UNIQUE INDEX leads_one_per_record ON leads (workspace_id, entity_ref);
CREATE INDEX leads_status   ON leads (workspace_id, status, updated_at);
CREATE INDEX leads_owner    ON leads (workspace_id, owner_id, status);
CREATE INDEX leads_followup ON leads (workspace_id, follow_up_on) WHERE follow_up_on IS NOT NULL;
-- An owner must be a member of the lead's workspace (trigger on insert and update).

CREATE TABLE lead_notes (
  id         TEXT PRIMARY KEY CHECK (id GLOB 'note_*'),
  lead_id    TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  author_id  TEXT NOT NULL,
  body       TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL,
  edited_at  TEXT
);
CREATE INDEX lead_notes_lead ON lead_notes (lead_id, created_at);

CREATE INDEX workspace_events_target ON workspace_events (workspace_id, target, created_at);
```

**How the requirements are met:**

| Requirement | How |
|---|---|
| One tracking record per workspace and record | The unique index `(workspace_id, entity_ref)`. Tracking the same record from a second list returns the existing lead, so a record in several lists shares one history. |
| No duplicated data | Only the reference is stored. Names, companies and contact details are read from the product databases at display time, and contact values stay masked as they are today. |
| Safe concurrent updates | Every change sends the `version` it saw and updates `WHERE version = ?`. A stale change fails with `lead_changed` and the board reloads that card. Bulk changes run as one D1 batch. |
| Member leaves | In the same batch as the removal, their leads become unassigned. `ON DELETE SET NULL` also covers account deletion. |
| Notes on a deleted lead | Untracking a lead deletes its notes; the activity log keeps the events (ids only, never note text). |
| Priority | Not supported anywhere today, so it is left out (brief §3). |

**Rollback:** nothing else references the new tables. Switching the feature off hides it, and the tables can be dropped by a later migration without touching lists, credits or records.

## 3. Who sees and changes what

**Visibility follows lists.** A member sees a lead only if its record is in at least one list they can see: a workspace list, or their own private list. This keeps private lists private. It also means a lead tracked only from someone's private list stays invisible to the rest of the team until the record is put on a shared list.

| Action | Owner / Admin | Member |
|---|---|---|
| Track, untrack, change status, set follow-up | Yes | Yes, on leads they can see |
| Assign or reassign to any member, unassign | Yes | Yes, on leads they can see (shared work, like lists) |
| Add a note | Yes | Yes |
| Edit a note | Own notes only | Own notes only |
| Delete a note | Any note | Own notes only |

- No new roles or permissions: everything checks the existing `lists.manage` through `authorize()`, plus the visibility rule above.
- Workspace and list ids from the browser are hints only. Every call re-checks the workspace and that the lead is visible.
- Records that are deleted, suppressed or no longer published show as "No longer available", with no name. They can still be untracked.

## 4. APIs

All changes go through `POST /api/app/actions`: same-origin, session, launch controls and the workspace check. Domain logic lives in `src/lib/leads/`.

| Action | What it does |
|---|---|
| `lead.track` `{refs[], listId?}` | Creates leads with status New, or returns the existing ones. At most 100 refs per call. |
| `lead.update` `{leadIds[] or refs[], status?, ownerId?/null, followUpOn?/null, versions?}` | One or many leads, applied as one batch. Skipped leads are reported by reason: not visible, changed, or unavailable. |
| `lead.untrack` `{leadIds[]}` | Removes leads from tracking. |
| `lead.note_add`, `lead.note_edit`, `lead.note_delete` | Per the rights above. |
| `lead.list` `{listId?, status[], ownerId \| "me" \| "none", followUp: "overdue" \| "today" \| "week" \| {from,to}, q?, cursor}` | Cursor-paged, using the new indexes. |
| `lead.get` `{leadId}` | Detail: record summary (masked), status, owner, follow-up, notes, and history from the activity log. |

**Dates:** "overdue", "today" and "this week" use the person's time-zone preference (C-81). Follow-up dates are calendar days.

## 5. Activity log

The existing `workspace_events` table records each event, with `target` set to the lead id:

- `lead.tracked`
- `lead.status_changed` (from → to)
- `lead.assigned` (from → to)
- `lead.note_added`, `lead.note_edited`, `lead.note_deleted`
- `lead.follow_up_set`
- `lead.untracked`

Events store ids only, never note text or contact values. They appear in Settings → Activity, and the lead drawer reads them as the lead's history.

## 6. Interface

- **Lists page:** a "Pipeline" view beside the lists. It shows six columns (New → Lost) for every lead the person can see, or for one list when opened from that list.
- **Filters:**
  - status, owner (anyone, me, unassigned), follow-up (overdue, today, this week, a date range) and list;
  - the existing list search still works;
  - a filtered board can be bookmarked from its URL.
- **Cards:** name or business name, company where there is one, owner initials, and follow-up date. Overdue dates are shown in the error colour with the word "Overdue", never by colour alone.
- **Moving cards:**
  - Drag between columns on desktop.
  - Every card also has a "Move to…" menu, so keyboards, screen readers and phones get the same action.
  - Phones show one column at a time with status tabs, not a wide board.
- **List table:** "Track as leads" for the selected rows, plus Status, Owner and Follow-up columns for tracked records.
- **Lead drawer:**
  - the record summary and a link to its page;
  - status, owner and follow-up date, each editable;
  - notes with author and time, and edit or delete where allowed;
  - the history.
- **Follow-ups:**
  - an "Overdue" and an "Upcoming" filter on the board;
  - a small "Your follow-ups" panel on Home: due today, and overdue.
  - Inside UAEGTM only: no email, SMS or WhatsApp reminders.

## 7. Habibi

New tasks in the existing tool set:

- **`lead_update`:** "Mark these as Contacted", "Assign these leads to Ali", "Add a follow-up for next Monday".
  - Works on the selected rows or the open list.
  - Habibi resolves "Ali" against the workspace's members; if two names match, it asks which one.
  - It resolves "next Monday" to a date in the person's time zone and shows that date.
  - It returns a confirm card listing the change and the number of leads affected, and noting any it can't change.
  - Nothing changes until the person presses Confirm, which calls `lead.update` through the actions API: the same permission checks, no direct database access.
- **`lead_show`:** "Show my overdue follow-ups", "Show all leads in Meeting". It opens the pipeline with those filters; no confirmation is needed because it only reads.
- **What the AI provider sees:** only the message and the allowed values, as today. It never sees note text, contact values or member email addresses. Member names are matched on our server.

## 8. Tests (planned)

- **Unit and D1:**
  - all six statuses;
  - one lead per record under concurrent tracking;
  - stale-version conflicts and bulk partial skips;
  - owner must be a member, and is unassigned when they leave;
  - note rights: own edit, own delete, admin delete;
  - private-list visibility and workspace isolation (another workspace gets 404);
  - unavailable records;
  - activity events with no text.
- **Browser:**
  - track from a list;
  - move cards by drag and by menu;
  - assign, unassign, notes, follow-ups and the overdue indicator;
  - filters;
  - Habibi confirm and cancel;
  - a member and an admin on the same workspace;
  - phone layout;
  - axe checks.

## 9. Decisions for the founder

1. **Visibility follows lists** (recommended), or every tracked lead is visible to the whole workspace.
2. **Members can assign leads to anyone** (recommended, as with shared lists), or only owners and admins can assign others.
3. Should the pipeline be **workspace-wide** with a list filter (recommended), or **per list only**?

## 10. Estimate

About 2–3 days on staging. Production only with your approval.
