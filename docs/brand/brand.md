# Brand & design

Status: colours **Confirmed** (C-11, C-35) · design system v1 **built, awaiting founder review** (Phase 2.1, 2026-12-13).

## Colours
| Token | Value | Use | Contrast on white (WCAG, computed 2026-12-12) |
|---|---|---|---|
| `--color-bg` | `#FFFFFF` | Dominant background | — |
| `--color-ink` | `#171717` | Text, headings | 17.93:1 ✅ |
| `--color-primary` | `#00843D` | Buttons, links, active states | 4.81:1 ✅ AA text |
| `--color-accent` | `#FF0000` | Brand marks, large display moments, thin decorative lines | 4.0:1 ⚠️ fails AA for normal text; passes large text (≥24px, or ≥18.66px bold) |
| `--color-danger` (C-35) | `#B42318` | Errors, destructive actions | 6.57:1 ✅ |

Rules: red never carries body text or small labels; errors never use brand red. The full token set (greys, hovers, tints) lives in `src/lib/design/tokens.ts` and `src/app/globals.css`; a test keeps them identical and checks every text colour passes WCAG AA. `subtle` (3.22:1) is for decoration, placeholders and disabled controls only.

## Personality
Premium, precise, data-confident, built for the UAE. Not a government portal (no crests, no heavy flag imagery), not an email-list shop (no stock "leads" imagery), not a generic AI dashboard (no gradients-everywhere, no purple, no glassmorphism).

## Principles
- Data tables are the hero: dense, readable, sticky headers, column control, keyboard navigation, clear empty/loading/error states.
- Each product gets a distinct identity (icon + subtle accent usage) inside one consistent system.
- One system across the marketing site, app, admin and emails.
- English-only UI (C-36). Layouts still use logical CSS (start/end) because it costs nothing.

## Open
Logo, and whether to keep IBM Plex as the typeface: options for the founder before the customer-facing screens (2.2).

## Design system v1 (Phase 2.1)
Live reference: **Admin → System → Design system** (`/admin/design-system`): every token with its computed contrast, the type scale and every component with its rule.

- Components live in `src/components/ui/` and are imported from `@/components/ui`. Don't hand-style buttons, inputs or messages; extend a component instead.
- **Buttons:** `primary`, `secondary`, `quiet`, `danger`; sizes `md` (36px) and `sm` (32px). One primary per area. Labels say what happens. `danger` always goes through `ConfirmDialog`.
- **Forms:** every control sits in a `Field` (visible label, hint, error, screen-reader wiring). Mark optional fields, not required ones. Errors say how to fix it.
- **Messages:** `Notice` for page messages (info, success, warn, error); `StatusBadge` for statuses (dot + word, never colour alone).
- **Tables:** `DataTable`: sortable, sticky header, numbers end-aligned, with empty, loading and error states.
- **Type:** IBM Plex Sans; Plex Mono for identifiers only; tabular figures. Page title 24/32 600 · section 16/24 600 · body 14/20 · small 12/16. Nothing smaller than 12px.
- **Accessibility gate:** the e2e suite runs axe-core (WCAG 2.1 A/AA) on the design system and sign-in pages on every push.
