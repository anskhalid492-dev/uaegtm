# Press & Media Kit

Status: **Proposed** (C-144, built on staging 2026-12-26, awaiting founder review).

Public page `/press`; admin at Admin → Marketing → Press & Media Kit (`/admin/press`). Code: `src/lib/press/`, `src/components/marketing/press-page.tsx`, `src/components/admin/press/`. Tables: core migration `0047_press.sql`, seed `0048_press_seed.sql`.

## How it works

- **Workflow:** draft → pending approval → approved → published → archived. Unpublish returns a row to approved. There is one admin level (C-67), so the same admin can submit and approve; every step is in the audit log.
- **Only published content is public:** the page, the file route `/press/files/[id]` and the ZIP read published rows only. Editing a published file, fact, product area or result sends it back to draft. The four company texts (one-line, short, full, usage) keep their published version live while a new draft is reviewed.
- **Live values:** "Availability" comes from Launch controls; "Press contact" is the `contact_email` setting. Neither is typed anywhere.
- **Files:** official brand files ship with the site in `public/brand` (rebuilt from `scripts/brand`) and can't be replaced by upload, only archived. Uploads go to private R2 under `press/`, checked by their bytes: PNG, JPEG or WebP; SVG for logos, symbols and icons only, refused if it contains scripts, event handlers, embedded content or outside references; PDF for brand guidelines; MP4 or WebM up to 50 MB for videos (longer films as YouTube or Vimeo links). Every served file has `nosniff` and a sandboxing CSP.
- **ZIP package:** built on the queue (`press.package` job) from published, downloadable files marked "In the ZIP package", plus the published descriptions, facts, product overview, brand guidelines text and a README with version and date. It streams into private R2; the current published package stays the public download until a new one is published (`/press/download`). Every version stays in the history.
- **Downloads:** counted per file and per package by the public routes only; admin previews aren't counted. No other analytics.

## Asset inventory (2026-12-26)

| Asset | Status |
|---|---|
| Logo set: horizontal, on-dark, one-colour charcoal and white, stacked (light and dark), Gateway symbol (light and dark), app icon, favicon, social avatar; SVG and PNG | Available, published |
| Product screenshots: home, people search, company search, company profile, professional profile, local business search, local business profile, Opportunity Finder, Habibi research, team and permissions | Captured from the real app on synthetic data (local build, 2880 × 1800), published |
| Company descriptions (one-line, short, full) and asset usage text | Written from the implemented product, published |
| Facts: product name, website, category, primary market, audience, products, business model; availability and press contact (live) | Published |
| Product areas: B2B Intelligence, Local Business Intelligence, Opportunity Finder, Habibi, workspaces and teams, credits | Published |
| Brand guidelines: colours, logo versions, clear space, minimum size, backgrounds, don'ts, typography | From confirmed brand decisions (`src/lib/press/brand.ts`) |

## Missing: needs founder input

- Company facts: legal name, founding year, founders, headquarters, registration details. None are published.
- Official social profiles (add them as "Official social profile" facts once they exist).
- A named spokesperson or a dedicated press address (the page uses the monitored `contact_email` and the contact form).
- Product videos (none exist yet; the section stays hidden).
- Results and case studies (none approved; the section stays hidden).
- A downloadable brand guidelines PDF (only the on-page rules and a text file in the ZIP for now).
- Confirmation of the clear-space rule ("half the symbol's width", carried over from the old arch rule).
- Legal review of the asset usage text before launch (it grants no rights beyond editorial coverage).
- Screenshots show the app's current green (pre-palette) look; recapture once the app moves to the approved palette.
