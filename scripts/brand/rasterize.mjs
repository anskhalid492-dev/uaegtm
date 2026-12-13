// Renders the PNG brand assets from the SVGs in public/brand (run generate.py first).
// Usage: node scripts/brand/rasterize.mjs   (set CHROME to a Chrome binary if Playwright's isn't installed)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const dir = join(import.meta.dirname, "../../public/brand");
const svg = (f) => readFileSync(join(dir, f), "utf8");
const img = (f, style) => `<img src="data:image/svg+xml;base64,${Buffer.from(svg(f)).toString("base64")}" style="${style}">`;

const jobs = [
  // [file, width, height, background, inner html]
  ["app-icon-512.png", 512, 512, "transparent", img("app-icon.svg", "width:512px;height:512px")],
  ["app-icon-192.png", 192, 192, "transparent", img("app-icon.svg", "width:192px;height:192px")],
  // iOS rounds the corners itself: full-bleed white square, symbol at 60%
  ["apple-touch-icon.png", 180, 180, "#FFFFFF", img("symbol.svg", "width:108px;height:108px")],
  // Social avatars are cropped to a circle: keep the symbol inside the safe circle
  ["social-avatar.png", 800, 800, "#FFFFFF", img("symbol.svg", "width:400px;height:400px")],
  ["social-avatar-dark.png", 800, 800, "#171717", img("symbol-on-dark.svg", "width:400px;height:400px")],
  // Email clients don't show SVG: 2x PNG, shown at 28px tall
  ["lockup-email@2x.png", 0, 56, "transparent", img("lockup.svg", "height:56px")],
  // Transparent lockups for slides, documents and partners (1200 px wide)
  ["lockup-1200.png", 1200, 217, "transparent", img("lockup.svg", "width:1200px;height:217px")],
  ["lockup-on-dark-1200.png", 1200, 217, "transparent", img("lockup-on-dark.svg", "width:1200px;height:217px")],
  ["lockup-black-1200.png", 1200, 217, "transparent", img("lockup-black.svg", "width:1200px;height:217px")],
  ["lockup-white-1200.png", 1200, 217, "transparent", img("lockup-white.svg", "width:1200px;height:217px")],
  ["symbol-48@2x.png", 96, 96, "transparent", img("symbol.svg", "width:96px;height:96px")],
  ["favicon-16.png", 16, 16, "transparent", img("favicon-16.svg", "width:16px;height:16px")],
  ["favicon-32.png", 32, 32, "transparent", img("favicon-32.svg", "width:32px;height:32px")],
  ["favicon-48.png", 48, 48, "transparent", img("symbol.svg", "width:48px;height:48px")],
  // Link preview (Open Graph): lockup and one line of real positioning
  ["og-image.png", 1200, 630, "#FFFFFF",
    `<div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:40px;padding:0 120px;box-sizing:border-box">
       ${img("lockup.svg", "height:120px;width:auto;align-self:flex-start")}
       <p style="margin:0;font:500 40px/1.3 'IBM Plex Sans',sans-serif;color:#5A615E;max-width:860px">Sales and market intelligence for the UAE.</p>
     </div><div style="position:absolute;left:0;top:0;bottom:0;width:24px;background:#FF0000"></div>`],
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
