// The app's colour variables remapped to the approved brand palette (C-102). Used where app components appear
// inside the website palette: the sign-in and sign-up pages (C-104) and the product previews on landing pages
// (C-108), so a reused app component looks like the brand rather than the older app greens.
import type { CSSProperties } from "react";

export const APP_PALETTE = {
  "--color-brand-green": "#244B3B",
  "--color-brand-green-hover": "#1A3A2D",
  "--color-brand-green-tint": "#DCE5D5",
  "--color-forest": "#244B3B",
  "--color-forest-hover": "#1A3A2D",
  "--color-mint": "#EBF0E6",
  "--color-mint-line": "#DCE5D5",
  "--color-ink": "#30342D",
  "--color-muted": "#596055",
  "--color-subtle": "#7D8278",
  "--color-surface": "#F5EFE3",
  "--color-line": "#E2DCCF",
  "--color-line-strong": "#CFC8B8",
} as CSSProperties;
