"""Generates the UAEGTM brand assets (C-102): the Arch symbol + the founder's custom "uaegtm" wordmark
(C-42 letter shapes, unchanged), in the approved palette (Olive Forest, Sage, Warm Charcoal, Cream, White).
"uae" is Warm Charcoal; "gtm" and the cut in the "a" are Olive Forest (Sage on dark backgrounds).

Run: python3 scripts/brand/generate.py
Then: node scripts/brand/rasterize.mjs        (PNG and ICO files)

Symbol: the Gateway (C-139): three receding pointed arches (UAE architecture: doorways, arcades,
wind-tower courtyards) on a superellipse tile. 48-unit grid; the tile fills it and sits on the text baseline.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wordmark import BASELINE, GLYPHS, WM_H, WM_W, WM_X, WM_Y  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "brand"

FOREST, SAGE, CHARCOAL, CREAM, WHITE = "#244B3B", "#DCE5D5", "#30342D", "#F5EFE3", "#FFFFFF"

# --- symbol geometry (48 grid) ---
# The symbol is the "Gateway" (C-139, made the site-wide symbol 2026-12-26): three receding pointed arches
# (a doorway seen in depth) rising from the bottom edge of a superellipse tile. The same two-centred arch
# geometry as the original Arch symbol, now inside the tile. The tile fills the whole 48 grid.
import math  # noqa: E402


def arch_path(a, ys, yt, base, cx=24):
    """A two-centred pointed arch: half-width a, springing line ys, apex yt, sides down to base."""
    r = (a * a + (ys - yt) ** 2) / (2 * a)
    return f"M{cx - a:g} {base:g}V{ys:g}A{r:.3f} {r:.3f} 0 0 1 {cx:g} {yt:g}A{r:.3f} {r:.3f} 0 0 1 {cx + a:g} {ys:g}V{base:g}Z"


def squircle(n=5, steps=72):
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s_ = math.cos(t), math.sin(t)
        pts.append(f"{24 + 24 * math.copysign(abs(c) ** (2 / n), c):.2f} {24 + 24 * math.copysign(abs(s_) ** (2 / n), s_):.2f}")
    return "M" + "L".join(pts) + "Z"


SQ = squircle()
GATE = [(15, 24, 7), (10.4, 26.5, 13.2), (6, 30, 20.5)]       # 32 px and up
GATE_SMALL = [(16, 24, 6), (9, 27.5, 15), (4.5, 32, 25)]       # 16 px: thicker bands so it stays readable
GATE_PATHS = [arch_path(a, ys, yt, 49) for a, ys, yt in GATE]
ARCH_TOP, ARCH_BOTTOM, ARCH_LEFT, ARCH_RIGHT = 0, 48, 0, 48   # the tile's box in the 48 grid


def word(ink, accent):
    """The wordmark at x 0 (reference y kept: "t" top 266, baseline 471). accent colours "gtm" and the a's cut."""
    fill = {"ink": ink, "red": accent, "green": accent}
    return (f'<g transform="translate({-WM_X} 0)">'
            + "".join(f'<path fill-rule="evenodd" fill="{fill[role]}" d="{d}"/>' for _, role, d in GLYPHS) + "</g>")


_ids = {"n": 0}


def symbol_shapes(tile, tiers):
    """The Gateway tile. tiers = three colours (outer, middle, inner arch); None = one colour, arches cut out."""
    _ids["n"] += 1
    cid = f"g{_ids['n']}"
    clip = f'<defs><clipPath id="{cid}"><path d="{SQ}"/></clipPath></defs>'
    if tiers is None:
        return clip + f'<path fill="{tile}" fill-rule="evenodd" clip-path="url(#{cid})" d="{SQ}{"".join(GATE_PATHS)}"/>'
    arches = "".join(f'<path fill="{c}" d="{d}"/>' for d, c in zip(GATE_PATHS, tiers))
    return clip + f'<path fill="{tile}" d="{SQ}"/><g clip-path="url(#{cid})">{arches}</g>'


def tile(bg, arch, dot, size=48, radius=11, scale=0.7):
    """Kept for older callers: the symbol centred on a rounded square."""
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

# Colour sets (tile, arch colours, "uae", accent): light backgrounds (cream, white), dark forest backgrounds,
# one-colour charcoal / white (arches cut out of the tile).
LIGHT = (CREAM, FOREST, SAGE)
SETS = {
    "": (FOREST, LIGHT, CHARCOAL, FOREST),
    "-on-dark": (CREAM, (FOREST, CREAM, SAGE), CREAM, SAGE),
    "-black": (CHARCOAL, None, CHARCOAL, CHARCOAL),
    "-white": (WHITE, None, WHITE, WHITE),
}

# --- symbol only ---
for suffix, (arch, dot, _, _) in SETS.items():
    write(f"symbol{suffix}.svg", svg(48, 48, symbol_shapes(arch, dot)))

# --- wordmark only (reference pixels) ---
for suffix, (_, _, ink, accent) in SETS.items():
    write(f"wordmark{suffix}.svg", svg(WORD_W, WM_H, word(ink, accent), y=WORD_TOP))

# --- horizontal lockup: the tile as tall as the "t", sitting on the baseline ---
H = 215                      # tile height: from the baseline to the top of the "t"
K = H / (ARCH_BOTTOM - ARCH_TOP)
GAP = round(0.26 * H)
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
SH = 520
SK = SH / (ARCH_BOTTOM - ARCH_TOP)
S_SYM_W = (ARCH_RIGHT - ARCH_LEFT) * SK
S_GAP = 110
S_W = max(WORD_W, S_SYM_W)
S_H = SH + S_GAP + WM_H


def stacked(arch, dot, ink, accent):
    sx = (S_W - S_SYM_W) / 2 - ARCH_LEFT * SK
    wx = (S_W - WORD_W) / 2
    return (f'<g transform="translate({sx:g} {-ARCH_TOP * SK:g}) scale({SK:g})">{symbol_shapes(arch, dot)}</g>'
            f'<g transform="translate({wx:g} {SH + S_GAP - WORD_TOP:g})">{word(ink, accent)}</g>')


for suffix, cols in SETS.items():
    write(f"lockup-stacked{suffix}.svg", svg(S_W, S_H, stacked(*cols)))

# --- app icons and favicons (C-139): the Gateway at icon sizes (16 px uses thicker bands). ---
def gateway(bg, tiers, cols, size=48, full_bleed=False):
    """The icon at any size. full_bleed draws a plain square (iOS rounds corners itself)."""
    k = size / 48
    shape = f'<rect width="48" height="48" fill="{bg}"/>' if full_bleed else f'<path fill="{bg}" d="{SQ}"/>'
    clip = "" if full_bleed else f'<defs><clipPath id="t"><path d="{SQ}"/></clipPath></defs>'
    arches = "".join(f'<path fill="{c}" d="{arch_path(a, ys, yt, 49)}"/>' for (a, ys, yt), c in zip(tiers, cols))
    g = f'<g clip-path="url(#t)">{arches}</g>' if clip else arches
    return f'<g transform="scale({k:g})">{clip}{shape}{g}</g>'


write("app-icon.svg", svg(512, 512, gateway(FOREST, GATE, LIGHT, 512)))
write("app-icon-dark.svg", svg(512, 512, gateway(CREAM, GATE, (FOREST, CREAM, SAGE), 512)))
write("app-icon-square.svg", svg(512, 512, gateway(FOREST, GATE, LIGHT, 512, full_bleed=True)))
fav = svg(48, 48, gateway(FOREST, GATE, LIGHT))
for name in ("favicon.svg", "favicon-32.svg"):
    write(name, fav)
write("favicon-16.svg", svg(16, 16, gateway(FOREST, GATE_SMALL, LIGHT, 16)))
write("icon.svg", fav, ROOT / "src" / "app")

# --- the <Logo> component draws the same paths inline ---
ts = [
    "// Generated by scripts/brand/generate.py (C-102). Don't edit by hand.",
    f'export const TILE = "{SQ}";',
    "export const GATE: readonly string[] = [" + ", ".join(f'"{d}"' for d in GATE_PATHS) + "];",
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
