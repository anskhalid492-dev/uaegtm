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

## Approved brand palette and website look (C-102, layout C-100)

**Status:** Confirmed (founder, 2026-12-22). The approved brand palette is the single source of truth for the website and the logo. The customer app, admin and emails still use the system above until they are moved over (open follow-up).

| Name | Value | Token | Use | Contrast |
|---|---|---|---|---|
| Olive Forest | `#244B3B` | `olive` | Primary buttons, links, highlight boxes, logo arch | cream on it 8.6:1; on white 9.8:1 |
| Sage | `#DCE5D5` | `sage`, `sage-light` | Quiet panels, chips, logo point, accents on dark | charcoal on it 9.8:1; on forest 7.6:1 |
| Warm Charcoal | `#30342D` | `black` | Text, dark sections, footer, wordmark | on cream 11.1:1 |
| Cream | `#F5EFE3` | `cream` | Page background, text on dark | — |
| White | `#FFFFFF` | — | Cards, product windows | — |

Derived tints (never replace the five above): forest hover `#1A3A2D`, sage faint `#EBF0E6` (stage backgrounds), sage deep `#B9CBBD` (decoration only), cream deep `#ECE4D3`, secondary text `#596055` (5.7:1 on cream, 5.0:1 on sage).

- **Type:** Outfit (variable, self-hosted from `@fontsource-variable/outfit`, OFL-1.1), extra-bold headlines with tight tracking; body Outfit regular.
- **Highlight (`<Mark>`, C-102):** an **Olive Forest** box with slightly hand-cut wavy edges and cream text (8.6:1) behind a few key words. Every highlight uses it (founder, 2026-12-22; a red version was tried and rejected). Headline phrases only, never body text. Each wrapped line gets its own box.
- **Arabic touches:** IBM Plex Sans Arabic SemiBold (OFL-1.1, self-hosted), used only for short Arabic words such as the hero greeting.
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

## Logo (symbol and colours C-102, 2026-12-22; wordmark letters C-42)
**Symbol: the Gateway** (C-139; the site-wide symbol since 2026-12-26, founder: "remove our old logo and add our new one"). Three receding pointed two-centred arches (Cream, Olive Forest, Sage), a UAE doorway seen in depth, rising from the bottom edge of a superellipse Olive Forest tile. On dark backgrounds: a Cream tile with Olive Forest, Cream and Sage arches. One-colour versions cut the arches out of the tile. It is the symbol in every lockup, the `<Logo>`/`<LogoSymbol>` components, the app icon, the favicon (a bolder version at 16 px) and emails; iOS and social avatars use the full-bleed square. It replaces the single Arch-with-a-point symbol (C-102), which replaced the C-37 Hoist Monogram.

**Wordmark: custom lowercase `uaegtm`** (C-42 letter shapes, unchanged at the founder's request), drawn by the founder and rebuilt as vector paths. Colours (C-102): `uae` in Warm Charcoal; `gtm` and the triangle inside the open `a` (no crossbar) in Olive Forest. On dark backgrounds: `uae` Cream, `gtm` and triangle Sage. Letters are geometric: straight stems, rounded outer corners, and angled cuts on the stroke ends of a, e, g and t. It is not a font, so it can't be typed; use the files or `<Logo>`. Reference drawing: [`docs/brand/reference/wordmark-reference.png`](reference/wordmark-reference.png). Earlier explorations: [design canvas](https://claude.ai/artifact/93AeD4ssD5Eok18bMrETGc).

- **Construction:** the Gateway tile sits on the baseline and rises to the top of the t; the gap from tile to u is 0.26 of the tile's height; the g's descender is the only part below. Stacked version: a larger tile centred above the wordmark. Letter geometry lives in `scripts/brand/wordmark.py`, arch geometry in `scripts/brand/generate.py`.
- **Versions:** horizontal, stacked, symbol only, wordmark only, each in colour (cream/white backgrounds), on-dark (Olive Forest or charcoal), one-colour charcoal and one-colour white.
- **Clear space:** at least half the symbol's width on every side (carried over from the arch rule; awaiting founder confirmation, C-144).
- **Minimum size:** full logo 96px wide on screen (25mm in print); symbol 16px. Below that, use the symbol alone.
- **Don't:** recolour, stretch, retype in a font, outline, rotate, add shadows or effects, rearrange the letters, or remove the triangle in the a. In product UI the wordmark always appears with the symbol. The design system page shows these as examples.
- **Files:** `public/brand/` (served at `/brand/...`), generated by `scripts/brand/generate.py` (SVG and `src/components/ui/logo-paths.ts`) and `scripts/brand/rasterize.mjs` (PNG). Rebuild, never hand-edit. In the app use `<Logo>` / `<LogoSymbol>` from `@/components/ui`; `<Logo>` draws the same paths inline and lines up with text by the symbol (the g's descender hangs below).
- **Set (downloads on Admin → System → Design system):** lockup SVG (light, on-dark, black, white) and transparent 1200px PNGs of each · stacked lockup SVG (light, on-dark, black, white) and 800px PNGs (light, on-dark) · wordmark only (light, on-dark, black, white) · symbol (light, on-dark, black, white) · app icon (light, dark; 192/512 PNG) · favicon (`.ico` 16/32/48, SVG and PNG 16/32/48 on the Olive Forest tile) · Apple touch icon · social avatars (light, dark) · email lockup PNG @2x (show at 28px tall) · Open Graph image 1200×630.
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
