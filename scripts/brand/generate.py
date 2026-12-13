"""Generates the UAEGTM SVG brand assets (decision C-37: Hoist Monogram).

Run: python3 scripts/brand/generate.py   (needs fonttools)
Then: node scripts/brand/rasterize.mjs   (PNG and ICO files)

The wordmark is IBM Plex Sans SemiBold (OFL), converted to outlines so the
files never depend on an installed font.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "brand"
FONT = ROOT / "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff"

INK, WHITE, RED, GREEN = "#171717", "#FFFFFF", "#FF0000", "#00843D"
TRACKING = 0.02  # em
TEXT = "UAEGTM"

# --- symbol: 48-unit grid. Red hoist stem, green base, ink stem with a rising cut. ---
def symbol_shapes(ink, red=RED, green=GREEN, s=1.0):
    return (f'<rect x="0" y="0" width="{13*s:g}" height="{48*s:g}" fill="{red}"/>'
            f'<rect x="{13*s:g}" y="{35*s:g}" width="{35*s:g}" height="{13*s:g}" fill="{green}"/>'
            f'<polygon points="{35*s:g},{9*s:g} {48*s:g},0 {48*s:g},{35*s:g} {35*s:g},{35*s:g}" fill="{ink}"/>')

# Pixel-snapped versions for tiny favicons (edges land on whole pixels).
def symbol_snapped(px, ink):
    stem = round(px * 13 / 48)
    base = px - stem if px >= 32 else stem  # keep stem and base equally thick
    base = stem
    cut = max(1, round(px * 9 / 48))
    return (f'<rect x="0" y="0" width="{stem}" height="{px}" fill="{RED}"/>'
            f'<rect x="{stem}" y="{px-base}" width="{px-stem}" height="{base}" fill="{GREEN}"/>'
            f'<polygon points="{px-stem},{cut} {px},0 {px},{px-base} {px-stem},{px-base}" fill="{ink}"/>')

def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>\n')

# --- wordmark outlines ---
font = TTFont(str(FONT))
upm = font["head"].unitsPerEm
cap = font["OS/2"].sCapHeight
gs = font.getGlyphSet()
cmap = font.getBestCmap()
track = TRACKING * upm

def wordmark_path():
    pen = SVGPathPen(gs)
    bounds = BoundsPen(gs)
    x = 0.0
    names = [cmap[ord(c)] for c in TEXT]
    for i, n in enumerate(names):
        # font units are y-up; flip to SVG y-down with the baseline at y = cap
        t = (1, 0, 0, -1, x, cap)
        gs[n].draw(TransformPen(pen, t))
        gs[n].draw(TransformPen(bounds, t))
        x += gs[n].width + (track if i < len(names) - 1 else 0)
    xmin, ymin, xmax, ymax = bounds.bounds
    return pen.getCommands(), xmin, ymin, xmax, ymax

D, XMIN, YMIN, XMAX, YMAX = wordmark_path()
WM_W, WM_H = XMAX - XMIN, YMAX - YMIN  # tight box incl. overshoot of G

def wordmark_group(color, dx, dy, scale):
    return f'<g transform="translate({dx:.2f} {dy:.2f}) scale({scale:.5f}) translate({-XMIN:.1f} {-YMIN:.1f})"><path d="{D}" fill="{color}"/></g>'

def write(name, text):
    (OUT / name).write_text(text)
    print(f"{name:32s} {len(text):6d} bytes")

OUT.mkdir(parents=True, exist_ok=True)

# Symbol
for name, ink, title in [("symbol.svg", INK, "UAEGTM"), ("symbol-on-dark.svg", WHITE, "UAEGTM")]:
    write(name, svg(48, 48, symbol_shapes(ink), title))
write("symbol-black.svg", svg(48, 48, symbol_shapes(INK, INK, INK), "UAEGTM"))
write("symbol-white.svg", svg(48, 48, symbol_shapes(WHITE, WHITE, WHITE), "UAEGTM"))

# Wordmark (cap height = 100 units in the file)
s = 100 / cap
ww, wh = WM_W * s, WM_H * s
for name, col in [("wordmark.svg", INK), ("wordmark-on-dark.svg", WHITE)]:
    write(name, svg(round(ww, 2), round(wh, 2), wordmark_group(col, 0, 0, s), "UAEGTM"))

# Horizontal lockup: symbol is 1.5x the cap height, centred on it; gap = 0.6x cap height.
CAPH = 100
SYM = 150
GAP = 60
sym_scale = SYM / 48
lock_w = SYM + GAP + ww
lock_h = SYM
cap_top = (SYM - CAPH) / 2
for name, ink in [("lockup.svg", INK), ("lockup-on-dark.svg", WHITE)]:
    body = f'<g transform="scale({sym_scale:g})">{symbol_shapes(ink)}</g>' + wordmark_group(ink, SYM + GAP, cap_top + (YMIN - 0) * s, s)
    write(name, svg(round(lock_w, 2), lock_h, body, "UAEGTM"))

# App icon: symbol at 62% on a rounded tile (light and dark)
for name, bg, ink in [("app-icon.svg", WHITE, INK), ("app-icon-dark.svg", INK, WHITE)]:
    k = 0.62 * 512 / 48
    off = (512 - 48 * k) / 2
    body = f'<rect width="512" height="512" rx="112" fill="{bg}"/><g transform="translate({off:g} {off:g}) scale({k:g})">{symbol_shapes(ink)}</g>'
    write(name, svg(512, 512, body, "UAEGTM"))

# Favicon SVG: follows the browser's light/dark theme
fav = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">'
       '<style>.k{fill:#171717}@media (prefers-color-scheme:dark){.k{fill:#FFFFFF}}</style>'
       f'<rect x="0" y="0" width="13" height="48" fill="{RED}"/><rect x="13" y="35" width="35" height="13" fill="{GREEN}"/>'
       '<polygon class="k" points="35,9 48,0 48,35 35,35"/></svg>\n')
write("favicon.svg", fav)
for px in (16, 32):
    write(f"favicon-{px}.svg", svg(px, px, symbol_snapped(px, INK), "UAEGTM"))
