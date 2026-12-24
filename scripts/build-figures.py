# Makes packages/core/styles/fonts/dm-sans-figures.woff2: the digits of the DM Sans beside it, all equally wide.
# Needs Python 3 with fontTools and brotli. Run it again after the DM Sans file changes.
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.iup import iup_delta, iup_delta_optimize

FONTS = Path(__file__).resolve().parent.parent / "packages/core/styles/fonts"
SOURCE = FONTS / "dm-sans-latin-opsz-normal.woff2"
TARGET = FONTS / "dm-sans-figures.woff2"
FAMILY = "DM Sans Figures"

# The zero is the widest digit. It gives up some of its side space and a little of its own width, so
# the others do not float. In font units, 1000 to the em.
TRIM = 60
ZERO_SCALE = 0.95


def region(variation):
    return tuple(sorted((axis, tuple(limits)) for axis, limits in variation.axes.items()))


def read(font, name):
    """The points of a glyph and, for each corner of the design space, how far every point moves."""
    points, control = font["glyf"]._getCoordinatesAndControls(name, font["hmtx"].metrics)
    moves = {}
    for variation in font["gvar"].variations[name]:
        deltas = variation.coordinates
        moves[region(variation)] = (
            iup_delta(deltas, points, control.endPts) if None in deltas else deltas
        )
    return points, control.endPts, moves


# The last four points of a glyph are not drawn. The first two of them are its left and right edge.
def edges(deltas):
    return deltas[-4][0], deltas[-3][0]


font = TTFont(SOURCE, recalcTimestamp=False)
options = subset.Options(layout_features=[], hinting=True, notdef_outline=False)
options.drop_tables += ["GDEF", "GPOS", "GSUB"]
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=range(ord("0"), ord("9") + 1))
subsetter.subset(font)

digits = [font.getBestCmap()[ord(digit)] for digit in "0123456789"]
glyphs = {name: read(font, name) for name in digits}
zero = digits[0]
width = font["hmtx"][zero][0] - TRIM
width_moves = {key: edges(d)[1] - edges(d)[0] for key, d in glyphs[zero][2].items()}

for name in digits:
    points, ends, moves = glyphs[name]
    if set(moves) != set(width_moves):
        raise SystemExit(f"{name} varies in other places than {zero}")
    scale = ZERO_SCALE if name == zero else 1
    glyph, count = font["glyf"][name], len(font["glyf"][name].coordinates)
    shift = (width - font["hmtx"][name][0] * scale) / 2
    drawn = [(round(x * scale + shift), y) for x, y in points[:count]]
    for index, point in enumerate(drawn):
        glyph.coordinates[index] = point
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = (width, glyph.xMin)
    outline = drawn + [(0, 0), (width, 0), (0, 0), (0, 0)]
    for variation in font["gvar"].variations[name]:
        deltas, wider = moves[region(variation)], width_moves[region(variation)]
        left, right = edges(deltas)
        shift = (wider - (right - left) * scale) / 2 - left * scale
        moved = [(round(x * scale + shift), round(y)) for x, y in deltas[:count]]
        moved += [(0, 0), (wider, 0), (0, 0), (0, 0)]
        variation.coordinates = iup_delta_optimize(moved, outline, ends, tolerance=0.5)

# Without this table every engine reads the widths from the glyphs, which now agree.
del font["HVAR"]
font["hhea"].advanceWidthMax = width
names = {1: FAMILY, 3: f"{FAMILY}, equal-width digits cut from DM Sans", 4: FAMILY, 6: "DMSansFigures"}
for record in font["name"].names:
    record.string = names.get(record.nameID, record.string)

font.flavor = "woff2"
font.save(TARGET)
print(f"{TARGET.name}: {TARGET.stat().st_size} bytes, digits {width} units wide")
