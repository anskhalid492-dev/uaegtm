// Colour tokens of the design system. Must match @theme in src/app/globals.css (tested).

export type ColourToken = { token: string; hex: string; use: string; text: "body" | "large" | "none"; rule?: string };

export const COLOUR_TOKENS: ColourToken[] = [
  { token: "ink", hex: "#171717", use: "Text and headings", text: "body" },
  { token: "muted", hex: "#5a615e", use: "Secondary text, labels", text: "body" },
  { token: "subtle", hex: "#8a918d", use: "Disabled text, placeholders, decoration", text: "none", rule: "Not for text people must read" },
  { token: "brand-green", hex: "#00843d", use: "Buttons, links, active states", text: "body" },
  { token: "brand-green-hover", hex: "#006b31", use: "Hover and pressed states; green text on tint", text: "body" },
  { token: "brand-red", hex: "#ff0000", use: "Brand mark and large display moments only", text: "large", rule: "Never body text, small labels or errors" },
  { token: "danger", hex: "#b42318", use: "Errors and destructive actions (C-35)", text: "body" },
  { token: "danger-hover", hex: "#912018", use: "Hover on destructive buttons", text: "body" },
  { token: "warn", hex: "#8a5a00", use: "Warnings", text: "body" },
  { token: "surface", hex: "#f5f7f6", use: "Bands, disabled fields, hover rows", text: "none" },
  { token: "line", hex: "#e2e6e4", use: "Dividers and table rules", text: "none" },
  { token: "line-strong", hex: "#cdd3d0", use: "Input and button borders", text: "none" },
];

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** WCAG 2.x contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG AA minimums: 4.5 for body text, 3 for large text (≥24px, or ≥18.66px bold). */
export const AA = { body: 4.5, large: 3 } as const;

// ---------- W0: layout tokens (docs/frontend/w0-design-system-proposal.md §2.3) ----------
// These map onto Tailwind's defaults on purpose, so there is one system, not two:
// spacing = Tailwind's 4px scale; radius = `rounded` (4px); breakpoints = Tailwind's sm/md/lg/xl.

/** Allowed spacing steps in px (Tailwind 1, 2, 3, 4, 5, 6, 8, 10, 12, 16). */
export const SPACING = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const;

export const RADII = {
  control: "rounded (4px): buttons, inputs, panels, cards, dialogs",
  pill: "rounded-full: badges' dots, filter chips, avatars, toggles",
  none: "0: table cells",
} as const;

export const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;

/** Stacking order: always use these z-index classes for these layers. */
export const LAYERS = { sticky: "z-20", menu: "z-30", drawer: "z-40", dialog: "z-50", toast: "z-60" } as const;

/** Content widths. */
export const WIDTHS = { app: 1200, reading: 1120, prose: "65ch" } as const;
