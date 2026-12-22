import localFont from "next/font/local";

// Self-hosted from @fontsource (no external font requests).
// IBM Plex chosen because IBM Plex Sans Arabic pairs with it for the future Arabic UI.
export const plexSans = localFont({
  variable: "--font-plex-sans",
  display: "swap",
  src: [
    { path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});

export const plexMono = localFont({
  variable: "--font-plex-mono",
  display: "swap",
  src: [
    { path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
  ],
});

// Public website only (C-100): Outfit, variable weight. OFL-1.1, self-hosted.
export const outfit = localFont({
  variable: "--font-outfit",
  display: "swap",
  weight: "100 900",
  src: [{ path: "../../node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2", style: "normal" }],
});

// Website Arabic touches (C-102): IBM Plex Sans Arabic SemiBold, OFL-1.1, self-hosted. Arabic glyphs only.
export const plexArabic = localFont({
  variable: "--font-arabic",
  display: "swap",
  preload: false,
  src: [{ path: "../../node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2", weight: "600", style: "normal" }],
});
