# Brand & design

Status: colours **Confirmed** (C-11) · design system **Proposed** (built in Phase 2).

## Colours
| Token | Value | Use | Contrast on white (WCAG, computed 2026-12-12) |
|---|---|---|---|
| `--color-bg` | `#FFFFFF` | Dominant background | — |
| `--color-ink` | `#171717` | Text, headings | 17.93:1 ✅ |
| `--color-primary` | `#00843D` | Buttons, links, active states | 4.81:1 ✅ AA text |
| `--color-accent` | `#FF0000` | Brand marks, large display moments, thin decorative lines | 4.0:1 ⚠️ fails AA for normal text; passes large text (≥24px, or ≥18.66px bold) |
| `--color-danger` (proposed P-09) | `#B42318` | Errors, destructive actions | 6.57:1 ✅ |

Rules: red never carries body text or small labels; errors never use brand red. Neutral greys for borders and surfaces will be defined with the design system.

## Personality
Premium, precise, data-confident, built for the UAE. Not a government portal (no crests, no heavy flag imagery), not an email-list shop (no stock "leads" imagery), not a generic AI dashboard (no gradients-everywhere, no purple, no glassmorphism).

## Principles
- Data tables are the hero: dense, readable, sticky headers, column control, keyboard navigation, clear empty/loading/error states.
- Each product gets a distinct identity (icon + subtle accent usage) inside one consistent system.
- One system across the marketing site, app, admin and emails.
- English first, RTL-ready from day one (logical CSS properties).

## Open
Typeface selection and logo, proposed in Phase 2 with options for the founder to choose from.
