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

// Website headlines only (C-98): Fraunces, soft axis. OFL-1.1, self-hosted.
export const fraunces = localFont({
  variable: "--font-fraunces",
  display: "swap",
  weight: "300 900",
  src: [{ path: "../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-soft-normal.woff2", style: "normal" }],
});
