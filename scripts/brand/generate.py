"""Generates the UAEGTM brand assets (C-102): the Arch symbol + the founder's custom "uaegtm" wordmark
(C-42 letter shapes, unchanged), in the approved palette (Olive Forest, Sage, Warm Charcoal, Cream, White).
"uae" is Warm Charcoal; "gtm" and the cut in the "a" are Olive Forest (Sage on dark backgrounds).

Run: python3 scripts/brand/generate.py
Then: node scripts/brand/rasterize.mjs        (PNG and ICO files)

Symbol: a pointed arch (UAE architecture: doorways, arcades, wind-tower courtyards) holding one point,
the buyer you found. 48-unit grid; the arch fills x 10-38, y 4-44, so it sits on the text baseline.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wordmark import BASELINE, GLYPHS, WM_H, WM_W, WM_X, WM_Y  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "brand"

FOREST, SAGE, CHARCOAL, CREAM, WHITE = "#244B3B", "#DCE5D5", "#30342D", "#F5EFE3", "#FFFFFF"

# --- symbol geometry (48 grid) ---
R = 18.57  # each side of the arch is an arc centred on the springing line (y 22): a two-centred arch
ARCH = f"M10 44V22A{R} {R} 0 0 1 24 4A{R} {R} 0 0 1 38 22V44Z"
DOT = (24, 31, 6)
DOT_PATH = "M18 31a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z"
ARCH_TOP, ARCH_BOTTOM, ARCH_LEFT, ARCH_RIGHT = 4, 44, 10, 38


def word(ink, accent):
    """The wordmark at x 0 (reference y kept: "t" top 266, baseline 471). accent colours "gtm" and the a's cut."""
    fill = {"ink": ink, "red": accent, "green": accent}
    return (f'<g transform="translate({-WM_X} 0)">'
            + "".join(f'<path fill-rule="evenodd" fill="{fill[role]}" d="{d}"/>' for _, role, d in GLYPHS) + "</g>")


def symbol_shapes(arch, dot):
    """Two colours: the arch and the point. dot=None cuts the point out (one-colour versions)."""
    if dot is None:
        return f'<path fill="{arch}" fill-rule="evenodd" d="{ARCH}{DOT_PATH}"/>'
    return f'<path fill="{arch}" d="{ARCH}"/><circle cx="{DOT[0]}" cy="{DOT[1]}" r="{DOT[2]}" fill="{dot}"/>'


def tile(bg, arch, dot, size=48, radius=11, scale=0.7):
    """App icon / favicon: the symbol centred on a rounded square."""
    k = size / 48 * scale
    off = (size - 48 * k) / 2
    return (f'<rect width="{size:g}" height="{size:g}" rx="{radius * size / 48:g}" fill="{bg}"/>'
            f'<g transform="translate({off:g} {off:g}) scale({k:g})">{symbol_shapes(arch, dot)}</g>')


def svg(w, h, body, title="UAEGTM", x=0, y=0):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:g} {y:g} {w:g} {h:g}" width="{w:g}" height="{h:g}" '
            f'role="img" aria-label="{title}"><title>{title}</title>{body}</svg>\n')


def write(name, text, where=OUT):
    (where / name).write_text(text)
    print(f"{name:34s} {len(text):6d} bytes")


OUT.mkdir(parents=True, exist_ok=True)
WORD_W, WORD_TOP = WM_W, WM_Y
DESC = WM_Y + WM_H - BASELINE  # the g's descender below the baseline

# Colour sets (arch, point, "uae", accent): light backgrounds (cream, white), dark forest backgrounds,
# one-colour charcoal / white.
SETS = {
    "": (FOREST, SAGE, CHARCOAL, FOREST),
    "-on-dark": (SAGE, FOREST, CREAM, SAGE),
    "-black": (CHARCOAL, None, CHARCOAL, CHARCOAL),
    "-white": (WHITE, None, WHITE, WHITE),
}

# --- symbol only ---
for suffix, (arch, dot, _, _) in SETS.items():
    write(f"symbol{suffix}.svg", svg(48, 48, symbol_shapes(arch, dot)))

# --- wordmark only (reference pixels) ---
for suffix, (_, _, ink, accent) in SETS.items():
    write(f"wordmark{suffix}.svg", svg(WORD_W, WM_H, word(ink, accent), y=WORD_TOP))

# --- horizontal lockup: arch as tall as the "t" plus a little, sitting on the baseline ---
H = 215                      # arch height: from the baseline to just above the "t"
K = H / (ARCH_BOTTOM - ARCH_TOP)
GAP = round(0.3 * H)
SYM_W = (ARCH_RIGHT - ARCH_LEFT) * K
LOCK_TOP = BASELINE - H      # top of the arch
LOCK_W = round(SYM_W + GAP + WORD_W, 1)
LOCK_H = H + DESC
SYM_X, SYM_Y = -ARCH_LEFT * K, LOCK_TOP - ARCH_TOP * K  # where the 48 grid's origin lands
WORD_X = SYM_W + GAP


def lockup(arch, dot, ink, accent):
    return (f'<g transform="translate({SYM_X:g} {SYM_Y:g}) scale({K:g})">{symbol_shapes(arch, dot)}</g>'
            f'<g transform="translate({WORD_X:g} 0)">{word(ink, accent)}</g>')


for suffix, cols in SETS.items():
    write(f"lockup{suffix}.svg", svg(LOCK_W, LOCK_H, lockup(*cols), x=0, y=LOCK_TOP))

# --- stacked lockup: larger arch centred over the wordmark ---
SH = 300
SK = SH / (ARCH_BOTTOM - ARCH_TOP)
S_SYM_W = (ARCH_RIGHT - ARCH_LEFT) * SK
S_GAP = 64
S_W = max(WORD_W, S_SYM_W)
S_H = SH + S_GAP + WM_H


def stacked(arch, dot, ink, accent):
    sx = (S_W - S_SYM_W) / 2 - ARCH_LEFT * SK
    wx = (S_W - WORD_W) / 2
    return (f'<g transform="translate({sx:g} {-ARCH_TOP * SK:g}) scale({SK:g})">{symbol_shapes(arch, dot)}</g>'
            f'<g transform="translate({wx:g} {SH + S_GAP - WORD_TOP:g})">{word(ink, accent)}</g>')


for suffix, cols in SETS.items():
    write(f"lockup-stacked{suffix}.svg", svg(S_W, S_H, stacked(*cols)))

# --- app icons and favicons: the symbol on a rounded Olive Forest tile (works on any background) ---
write("app-icon.svg", svg(512, 512, tile(FOREST, SAGE, FOREST, 512, 11)))
write("app-icon-dark.svg", svg(512, 512, tile(CREAM, FOREST, SAGE, 512, 11)))
fav = svg(48, 48, tile(FOREST, SAGE, FOREST, 48, 11, 0.76))
for name in ("favicon.svg", "favicon-32.svg"):
    write(name, fav)
write("favicon-16.svg", svg(16, 16, tile(FOREST, SAGE, FOREST, 16, 11, 0.8)))
write("icon.svg", fav, ROOT / "src" / "app")

# --- the <Logo> component draws the same paths inline ---
ts = [
    "// Generated by scripts/brand/generate.py (C-102). Don't edit by hand.",
    f'export const ARCH = "{ARCH}";',
    f'export const DOT_PATH = "{DOT_PATH}";',
    f"export const DOT = {{ cx: {DOT[0]}, cy: {DOT[1]}, r: {DOT[2]} }} as const;",
    f"export const SYMBOL_BOX = {{ x: {ARCH_LEFT}, y: {ARCH_TOP}, width: {ARCH_RIGHT - ARCH_LEFT}, height: {ARCH_BOTTOM - ARCH_TOP} }} as const;",
    f"export const LOCKUP = {{ x: 0, y: {LOCK_TOP}, width: {LOCK_W}, height: {LOCK_H}, archHeight: {H}, descender: {DESC}, "
    f"symbol: {{ x: {SYM_X:g}, y: {SYM_Y:g}, scale: {K:g} }}, wordX: {WORD_X:g} }} as const;",
    "export const WORDMARK_GLYPHS: readonly { glyph: string; role: \"ink\" | \"accent\"; d: string }[] = [",
    *[f'  {{ glyph: "{g}", role: "{"ink" if r == "ink" else "accent"}", d: "{d}" }},' for g, r, d in GLYPHS],
    "];",
    f"export const WORDMARK_SHIFT = {-WM_X};",
    "",
]
(ROOT / "src/components/ui/logo-paths.ts").write_text("\n".join(ts))
print("src/components/ui/logo-paths.ts")
