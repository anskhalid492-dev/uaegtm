"""UAEGTM wordmark geometry (C-42): the founder's lowercase "uaegtm" drawing, rebuilt as clean vector paths.

Units are pixels of the approved reference image (docs/brand/reference/wordmark-reference.png).
Every glyph is straight edges plus tangent quarter-ellipse corners and a few curves, fitted to the
reference (overlap 97-99% per letter, measured by scripts/brand/check_wordmark.py). Don't edit by hand:
change the drawing, refit, and record the change in the decision register.
"""

# (glyph, colour role, SVG path). Colour roles: ink = #171717, red = #FF0000, green = #00843D.
GLYPHS = [
    ("u", "ink", "M644,317H690V412.5a29.5,24 0 0 0 29.5,24H743a26,28 0 0 0 26,-28V361a37,43 0 0 1 37,-43H814.5V412a71.5,64 0 0 1 -71.5,64H708a64,69.5 0 0 1 -64,-69.5Z"),
    ("a", "ink", "M885,317H956a53,67 0 0 1 53,67V470H992Q982,471,970.5,461.5L949,423Q944,414,934,412H903Q890,414,885,423.5L866.5,459Q857,469,844,470H816L838,433C841,404.5,856,376,897.5,374H930Q949,374,964,387V368a33,14 0 0 0 -33,-14H843L857,330Q868,319,885,317Z"),
    ("atri", "red", "M918,421.5L946,471H888Z"),
    ("e", "ink", "M1092,318H1184.5a24,31 0 0 1 24,31V361a55.5,49 0 0 1 -55.5,49H1077V412a24.5,20 0 0 0 24.5,20H1209L1195,458Q1182.5,471,1169.5,471H1092a60,61.5 0 0 1 -60,-61.5V378a60,60 0 0 1 60,-60ZM1095,358H1164V361a25,17 0 0 1 -25,17H1079V370a16,12 0 0 1 16,-12Z"),
    ("g", "green", "M1288.5,317.5H1416.5L1396,351Q1388.5,356,1374,358H1302a27,31.5 0 0 0 -27,31.5V404a28,26 0 0 0 28,26H1365V418a38.5,42 0 0 1 38.5,-42H1410.5V474a57,60 0 0 1 -57,60H1233.5L1248.5,507Q1258,495,1275,493H1345a20,21.5 0 0 0 20,-21.5V464Q1359,469,1342,471H1289.5a62,76.5 0 0 1 -62,-76.5a61,77 0 0 1 61,-77Z"),
    ("t", "green", "M1477.5,266.5H1486V317.5H1567L1545,351Q1537,355,1530,358H1486V415a21,16 0 0 0 21,16H1559L1539,463Q1529,469,1523,470.5H1490a49,48.5 0 0 1 -49,-48.5V310a36.5,43.5 0 0 1 36.5,-43.5Z"),
    ("m", "green", "M1577,471V368a55,50 0 0 1 55,-50H1790a58,53 0 0 1 58,53V471H1800V377a22,18 0 0 0 -22,-18H1753a20,24 0 0 0 -20,24V471H1688V375a23,16 0 0 0 -23,-16H1639a16,23 0 0 0 -16,23V471Z"),
]

# Wordmark box in reference pixels: left of "u" to right of "m", top of "t" to bottom of "g".
WM_X, WM_Y, WM_W, WM_H = 644, 266, 1204.5, 268
X_HEIGHT_TOP, BASELINE = 317, 471

# The lockup keeps the existing Hoist symbol (C-37) unchanged: 217 px tall, sitting from the
# wordmark's ascender line (265) to just below the baseline, with a 70 px gap, as in the reference.
SYM_SIZE, SYM_X, SYM_Y = 217, 357, 265
LOCK_X, LOCK_Y, LOCK_W, LOCK_H = 357, 265, 1491.5, 269
