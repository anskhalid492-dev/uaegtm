// Renders the PNG brand assets from the SVGs in public/brand (run generate.py first).
// Usage: node scripts/brand/rasterize.mjs   (set CHROME to a Chrome binary if Playwright's isn't installed)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const dir = join(import.meta.dirname, "../../public/brand");
const svg = (f) => readFileSync(join(dir, f), "utf8");
const img = (f, style) => `<img src="data:image/svg+xml;base64,${Buffer.from(svg(f)).toString("base64")}" style="${style}">`;

// C-102 palette: Olive Forest #244B3B, Sage #DCE5D5, Warm Charcoal #30342D, Cream #F5EFE3.
const W = 1200, LH = 293; // lockup PNG height for 1200 px width (viewBox 4098.8 x 974 → 1200 x 285, rounded up)
const jobs = [
  // [file, width, height, background, inner html]
  ["app-icon-512.png", 512, 512, "transparent", img("app-icon.svg", "width:512px;height:512px")],
  ["app-icon-192.png", 192, 192, "transparent", img("app-icon.svg", "width:192px;height:192px")],
  // iOS rounds the corners itself: the full-bleed Gateway square (C-139)
  ["apple-touch-icon.png", 180, 180, "#244B3B", img("app-icon-square.svg", "width:180px;height:180px")],
  // Social avatars are cropped to a circle: the Gateway's arches sit inside the safe circle
  ["social-avatar.png", 800, 800, "#244B3B", img("app-icon-square.svg", "width:800px;height:800px")],
  ["social-avatar-dark.png", 800, 800, "#30342D", img("app-icon-dark.svg", "width:560px;height:560px")],
  // Email clients don't show SVG: 2x PNG, shown at 28px tall
  ["lockup-email@2x.png", 0, 56, "transparent", img("lockup.svg", "height:56px")],
  // Email header (C-140): the Gateway icon (C-139) beside the wordmark, 2x for a 32 px tall logo
  ["email-logo@2x.png", 0, 64, "transparent", `<div style="display:flex;align-items:center;gap:18px">${img("app-icon.svg", "width:64px;height:64px")}${img("wordmark.svg", "height:34px;width:auto")}</div>`],
  // Transparent lockups for slides, documents and partners (1200 px wide)
  ["lockup-1200.png", W, LH, "transparent", img("lockup.svg", "width:1200px;height:auto")],
  ["lockup-on-dark-1200.png", W, LH, "transparent", img("lockup-on-dark.svg", "width:1200px;height:auto")],
  ["lockup-black-1200.png", W, LH, "transparent", img("lockup-black.svg", "width:1200px;height:auto")],
  ["lockup-white-1200.png", W, LH, "transparent", img("lockup-white.svg", "width:1200px;height:auto")],
  ["lockup-stacked-800.png", 800, 640, "transparent", img("lockup-stacked.svg", "width:auto;height:600px")],
  ["lockup-stacked-on-dark-800.png", 800, 640, "transparent", img("lockup-stacked-on-dark.svg", "width:auto;height:600px")],
  ["symbol-48@2x.png", 96, 96, "transparent", img("symbol.svg", "width:96px;height:96px")],
  ["favicon-16.png", 16, 16, "transparent", img("favicon-16.svg", "width:16px;height:16px")],
  ["favicon-32.png", 32, 32, "transparent", img("favicon-32.svg", "width:32px;height:32px")],
  ["favicon-48.png", 48, 48, "transparent", img("favicon.svg", "width:48px;height:48px")],
  // Link preview (Open Graph): cream, lockup and one line of real positioning
  ["og-image.png", 1200, 630, "#F5EFE3",
    `<div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:44px;padding:0 120px;box-sizing:border-box">
       ${img("lockup.svg", "height:112px;width:auto;align-self:flex-start")}
       <p style="margin:0;font:500 42px/1.3 'IBM Plex Sans',sans-serif;color:#30342D;max-width:900px">The UAE is your market. Let's find your buyers.</p>
     </div><div style="position:absolute;left:0;top:0;bottom:0;width:24px;background:#244B3B"></div>`],
];

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
const page = await browser.newPage({ deviceScaleFactor: 1 });
const fontCss = `@font-face{font-family:'IBM Plex Sans';font-weight:500;src:url(data:font/woff2;base64,${readFileSync(join(import.meta.dirname, "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2")).toString("base64")})}`;
for (const [file, w, h, bg, inner] of jobs) {
  await page.setViewportSize({ width: w || 1200, height: h });
  await page.setContent(`<html><head><style>${fontCss}html,body{margin:0;background:${bg}}#c{position:relative;width:${w ? w + "px" : "max-content"};height:${h}px;display:flex;align-items:center;justify-content:center;background:${bg}}</style></head><body><div id="c">${inner}</div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator("#c").screenshot({ path: join(dir, file), omitBackground: bg === "transparent" });
  console.log(file);
}
await browser.close();
