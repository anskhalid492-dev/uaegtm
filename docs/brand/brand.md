# Brand & design

Status: colours **Confirmed** (C-11, C-35) · design system v1 **built, awaiting founder review** (Phase 2.1, 2026-12-13) · W0 **approved** (C-65, 2026-12-17).

## Colours
| Token | Value | Use | Contrast on white (WCAG, computed 2026-12-12) |
|---|---|---|---|
| `--color-bg` | `#FFFFFF` | Dominant background | — |
| `--color-ink` | `#171717` | Text, headings | 17.93:1 ✅ |
| `--color-primary` | `#00843D` | Buttons, links, active states | 4.81:1 ✅ AA text |
| `--color-accent` | `#FF0000` | Brand marks, large display moments, thin decorative lines | 4.0:1 ⚠️ fails AA for normal text; passes large text (≥24px, or ≥18.66px bold) |
| `--color-danger` (C-35) | `#B42318` | Errors, destructive actions | 6.57:1 ✅ |

Rules: red never carries body text or small labels; errors never use brand red. The full token set (greys, hovers, tints) lives in `src/lib/design/tokens.ts` and `src/app/globals.css`; a test keeps them identical and checks every text colour passes WCAG AA. `subtle` (3.22:1) is for decoration, placeholders and disabled controls only.

## Website look (C-100)

**Status:** Confirmed (founder, 2026-12-22). Public website only; the app, admin and emails keep the system above. Replaces C-98 and C-99.

| Name | Value | Use | Contrast |
|---|---|---|---|
| Cream | `#FAF5EA` | Page background | black on it 15.9:1 |
| Olive | `#5E6B21` | Primary buttons, links, marks | cream on it 5.4:1; as text on cream 5.4:1 |
| Olive dark | `#4A5419` | Button hover, text on sage | cream on it 7.5:1 |
| Black | `#1B1B18` | Text, dark sections, footer | — |
| Sage | `#A9B78F` | Accents on black, grid frames | on black 8.1:1 |
| Sage light | `#DCE4CC` | Highlighter marks, frames | black on it 13.2:1 |

- **Type:** Outfit (variable, self-hosted from `@fontsource-variable/outfit`, OFL-1.1), extra-bold headlines with tight tracking; body Outfit regular.
- **Highlighter:** a flat sage band behind the lower half of a few key words (`<Mark>`), never behind body text.
- **Buttons:** pills. Primary olive with cream text, dark black with cream text, secondary cream with a fine border. Small lift on hover.
- The logo, brand green and the red-only-for-marks rule are unchanged.

## Habibi and Home imagery (C-72)

The Habibi character (`public/home/habibi-hero.webp`) and Burj Khalifa skyline (`hero-burj.webp`) come from the founder's hero image (C-74); the six suggested-search photos and the flag banner come from the approved concept (C-72). Use the same Emirati character everywhere Habibi appears; never a robot or generic AI mascot. They are AI-generated, cut at the concept's resolution; replace them with higher-resolution versions of the same images when available. Don't add other people, photos or flag imagery without a new decision.

## Personality
Premium, precise, data-confident, built for the UAE. Not a government portal (no crests, no heavy flag imagery), not an email-list shop (no stock "leads" imagery), not a generic AI dashboard (no gradients-everywhere, no purple, no glassmorphism).

## Principles
- Data tables are the hero: dense, readable, sticky headers, column control, keyboard navigation, clear empty/loading/error states.
- Each product gets a distinct identity (icon + subtle accent usage) inside one consistent system.
- One system across the marketing site, app, admin and emails.
- English-only UI (C-36). Layouts still use logical CSS (start/end) because it costs nothing.

## Logo (symbol C-37, wordmark C-42; confirmed 2026-12-13)
**Symbol: Hoist Monogram.** A U drawn in three strokes: the red hoist stem (from the UAE flag's hoist band), a green base and an ink stem whose top is cut at a rising angle (growth). Unchanged since C-37; it is also the favicon and app icon.

**Wordmark: custom lowercase `uaegtm`** (C-42), drawn by the founder and rebuilt as vector paths. `uae` in ink, `gtm` in green, and a red triangle inside the open `a` (no crossbar). Letters are geometric: straight stems, rounded outer corners, and angled cuts on the stroke ends of a, e, g and t. It is not a font, so it can't be typed; use the files or `<Logo>`. Reference drawing: [`docs/brand/reference/wordmark-reference.png`](reference/wordmark-reference.png). Earlier explorations: [design canvas](https://claude.ai/artifact/93AeD4ssD5Eok18bMrETGc).

- **Construction:** the symbol runs from the t's ascender to just below the baseline; the gap from symbol to u is about one third of the symbol's height; the g's descender is the only part below the symbol. Geometry lives in `scripts/brand/wordmark.py` (fitted to the reference: 97–99% overlap per letter). The symbol was kept at its square C-37 proportions; the reference sketch drew it slightly wider.
- **Colours:** ink `#171717` (uae and the symbol's ink stem), green `#00843D` (gtm, symbol base), red `#FF0000` (triangle, symbol stem). On dark backgrounds ink becomes white; red and green stay. One-colour black or white only where colour is impossible (embossing, single-colour print, partner logo walls).
- **Clear space:** at least the width of the red stem on every side.
- **Minimum size:** full logo 96px wide on screen (25mm in print); symbol 16px. Below that, use the symbol alone.
- **Don't:** recolour, stretch, retype in a font, outline, rotate, add shadows or effects, rearrange the letters, or remove the red triangle. In product UI the wordmark always appears with the symbol. The design system page shows these as examples.
- **Files:** `public/brand/` (served at `/brand/...`), generated by `scripts/brand/generate.py` (SVG and `src/components/ui/logo-paths.ts`) and `scripts/brand/rasterize.mjs` (PNG). Rebuild, never hand-edit. In the app use `<Logo>` / `<LogoSymbol>` from `@/components/ui`; `<Logo>` draws the same paths inline and lines up with text by the symbol (the g's descender hangs below).
- **Set (downloads on Admin → System → Design system):** lockup SVG (light, on-dark, black, white) and transparent 1200px PNGs of each · wordmark only (light, on-dark, black, white) · symbol (light, on-dark, black, white) · app icon (light, dark; 192/512 PNG) · favicon (`.ico` 16/32/48, SVG that follows the browser theme, pixel-snapped 16/32) · Apple touch icon · social avatars (light, dark) · email lockup PNG @2x (show at 28px tall) · Open Graph image 1200×630.
- **Before registering or printing:** trademark search on the mark.

## Design system v1 (Phase 2.1)
Live reference: **Admin → System → Design system** (`/admin/design-system`): every token with its computed contrast, the type scale and every component with its rule.

- Components live in `src/components/ui/` and are imported from `@/components/ui`. Don't hand-style buttons, inputs or messages; extend a component instead.
- **Buttons:** `primary`, `secondary`, `quiet`, `danger`; sizes `md` (36px) and `sm` (32px). One primary per area. Labels say what happens. `danger` always goes through `ConfirmDialog`.
- **Forms:** every control sits in a `Field` (visible label, hint, error, screen-reader wiring). Mark optional fields, not required ones. Errors say how to fix it.
- **Messages:** `Notice` for page messages (info, success, warn, error); `StatusBadge` for statuses (dot + word, never colour alone).
- **Tables:** `DataTable`: sortable, sticky header, numbers end-aligned, with empty, loading and error states.
- **Type:** IBM Plex Sans; Plex Mono for identifiers only; tabular figures. Page title 24/32 600 · section 16/24 600 · body 14/20 · small 12/16. Nothing smaller than 12px.
- **Accessibility gate:** the e2e suite runs axe-core (WCAG 2.1 A/AA) on the design system and sign-in pages on every push.

## W0 shared design system (approved, C-65)
Extends v1; one system for the customer app and admin. Detail: [W0 implementation report](../frontend/w0-implementation-report.md).
- **Icons:** Lucide only, through `Icon` (16px, stroke 1.75). Icon-only buttons always have a label.
- **Corners and depth:** 4px `rounded` everywhere; one shadow (`shadow-overlay`) for menus, dialogs, drawers and toasts only.
- **Overlays:** `Dialog`, `Drawer`, `ConfirmDialog` (native `<dialog>`), `Menu`, `Tooltip`. Layers in `LAYERS` (`src/lib/design/tokens.ts`).
- **Feedback:** `Banner` for page-wide state, `Toast` for short confirmations (never for errors), `Notice` for page messages.
- **Figures:** `StatCard`, `Amount` (AED from minor units), `Credits`; format with `formatMoney`/`formatCredits`.
- **Navigation:** `AppShell` + `NavItem` (sidebar from 1024px, drawer below), `Breadcrumbs`, `Tabs`, `Steps`, `Pagination`; page templates `ListLayout`, `DetailLayout`, `SettingsSection`, `FlowLayout`.
