# B1: premium customer UI, design proposal

Status: **Proposed** (2026-12-18). Prototypes: [design canvas](https://claude.ai/artifact/JaXsPRYreqxtzcP5PGnws7) (Home/Habibi empty and in conversation, People search, Company search, each at 1280 / 768 / 390, sample data only). Nothing in the app has changed.

## Why the current UI looks basic (from the rendered W4/Habibi screens)

1. **One flat plane.** White page, white cards, 1px grey borders, a sidebar only 4% darker. Every region has the same weight, so nothing leads.
2. **Brand used as decoration only.** Green appears on buttons and links; ink and the red hoist stroke don't structure anything. It reads as a generic template.
3. **Card-in-card.** Habibi results sat in a bordered frame inside a bordered table inside the page, and Home stacked stat cards and two large empty-state cards under the assistant.
4. **Flat type scale.** Almost everything is 14px; the page's own heading ("Welcome, Hiba") was the smallest heading on Home.
5. **Habibi is a form.** A bordered textarea and plain paragraphs: no identity, no visible understanding of the request, results disconnected from the turn that produced them.
6. **States aren't designed.** Masked, revealed and saved look alike (or aren't shown); selected filters are only checkboxes; excluded values have no distinct look.

## Direction: "ink frame, white workspace, green action"

Same tokens, fonts, icons and 4px corners. No new colours.

| Element | Decision |
|---|---|
| Frame | Sidebar in **ink #171717** with the on-dark lockup; active item gets a green bar and a light fill. The workspace selector becomes a compact block with a green initials mark. This gives the app a strong, branded edge without colour washes |
| Canvas | Page background **surface #F5F7F6**; content sits on white sheets. Separation by background and spacing, not by borders on every block |
| Action | **Green** only for actions, selected filters and counts that matter. Ink for primary text and the selection toolbar |
| Brand red | Only in the Habibi mark (a thin hoist stroke beside the green base), never on text or states |
| Type | Display 32/40 for Habibi's question; page titles 24/32; body 14/20; tabular figures everywhere |
| Habibi | Ink mark with red hoist + green base. Large composer with a scope switch (Auto / People / Companies / Local). Suggestions as prompt tiles with the product they search. Each answer shows **"Interpreted as"** chips (editable), the real count and a preview of the first rows, with "Open in People search" and "Save search". A working state shows its steps (read request → applying filters → searching) |
| Filters | Collapsible groups on the grey rail; a green count badge when active and a one-line summary when collapsed. Values have three states: off, **included** (green box + tick) and **excluded** (ink box + ban icon, struck-through label, "Excluded" tag). "Exclude" appears on hover |
| Chips | Included: green tint. Excluded: white with a bold "Not" and struck-through value. Every chip removable |
| Results | One white sheet: toolbar → table → pager. Selecting rows turns the toolbar **ink** with Add to list / Reveal / Export, so bulk mode is unmistakable. Sticky checkbox and name columns while scrolling sideways |
| Contact states | **Masked**: grey field with dots (domain visible for emails, as today). **Revealed**: white field with a green open-lock and the value. **None**: a dash. Row badges: "In 2 lists" (green, bookmark) and "Revealed" (neutral, open lock) |
| Phone | Cards with the same states and two clear actions (Save / Reveal; a "More" action once revealed), filters in a drawer, the selection bar wraps |
| Right rail (Home ≥ 1280) | Credits with usage meter, saved searches, recent lists: text lists on white, no stat cards. It moves below the conversation on smaller screens |

## What depends on B2

"Job title (any of)", "Business email", sorting other than by name, saved searches, "In N lists" / "Revealed" status, page numbers and the Columns menu all need the B2 backend proposal. If any part is declined, the design drops that control rather than showing it inactive.

## Rollout after approval (B3)

Tokens and components first (sidebar, top bar, chips, filter group, table states, toolbar), then the search workspace, profiles, lists and saved searches, credits and team, then Home/Habibi. Each step is checked in the browser at 390/768/1280 with screenshots before it counts as done.
