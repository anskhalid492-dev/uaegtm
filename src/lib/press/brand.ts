// Brand guidelines shown on /press and written into the press kit (C-144). Every rule here comes from a
// confirmed brand decision (docs/brand/brand.md: palette C-102, logo C-102/C-143, wordmark C-42). Change the
// decision first, then this file; never add a rule that hasn't been decided.
export type Swatch = { name: string; hex: string; rgb: string; use: string; ink: "light" | "dark" };

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ");
const swatch = (name: string, hex: string, use: string, ink: Swatch["ink"]): Swatch => ({ name, hex, rgb: rgb(hex), use, ink });

export const PALETTE: Swatch[] = [
  swatch("Olive Forest", "#244B3B", "Primary colour: buttons, links, highlights and the symbol tile.", "light"),
  swatch("Sage", "#DCE5D5", "Quiet panels, chips and accents on dark backgrounds.", "dark"),
  swatch("Warm Charcoal", "#30342D", "Text, dark sections and the uae letters of the wordmark.", "light"),
  swatch("Cream", "#F5EFE3", "Page background and text on dark backgrounds.", "dark"),
  swatch("White", "#FFFFFF", "Cards and product windows.", "dark"),
];

export const LOGO_VERSIONS = [
  "Horizontal: the Gateway symbol beside the uaegtm wordmark. The default.",
  "Stacked: a larger symbol centred above the wordmark, for square spaces.",
  "Symbol only: for app icons, avatars and spaces too small for the full logo.",
  "Each comes in colour (cream or white backgrounds), on-dark (Olive Forest or charcoal backgrounds), one-colour charcoal and one-colour white.",
];

export const LOGO_RULES = {
  clearSpace: "Keep clear space of at least half the symbol's width on every side of the logo.",
  minimumSize: "Show the full logo at least 96px wide on screen (25mm in print) and the symbol at least 16px. Below that, use the symbol alone.",
  backgrounds: "Use the colour logo on cream or white, the on-dark logo on Olive Forest or charcoal, and a one-colour logo on photos or busy backgrounds.",
};

export const LOGO_DONTS = [
  "Don't recolour the logo or use colours outside the palette.",
  "Don't stretch, squash, rotate or outline it.",
  "Don't add shadows, glows or other effects.",
  "Don't retype the wordmark in a font or rearrange its letters: it's a custom drawing.",
  "Don't remove the triangle inside the a.",
  "Don't place the colour logo on a background that hides it.",
];

export const TYPOGRAPHY = [
  { name: "Outfit", use: "Website headlines and text. Extra-bold headlines with tight tracking." },
  { name: "IBM Plex Sans", use: "The UAEGTM app and admin, chosen for dense tables and numbers." },
];

/** Plain-text version for Brand-Guidelines/ in the ZIP package. */
export function guidelinesText(): string {
  return [
    "UAEGTM brand guidelines",
    "",
    "COLOURS",
    ...PALETTE.map((s) => `${s.name}  ${s.hex}  RGB ${s.rgb}  ${s.use}`),
    "",
    "LOGO VERSIONS",
    ...LOGO_VERSIONS.map((l) => `- ${l}`),
    "",
    "CLEAR SPACE",
    LOGO_RULES.clearSpace,
    "",
    "MINIMUM SIZE",
    LOGO_RULES.minimumSize,
    "",
    "BACKGROUNDS",
    LOGO_RULES.backgrounds,
    "",
    "PLEASE DON'T",
    ...LOGO_DONTS.map((l) => `- ${l}`),
    "",
    "TYPOGRAPHY",
    ...TYPOGRAPHY.map((t) => `${t.name}: ${t.use}`),
    "",
  ].join("\n");
}
