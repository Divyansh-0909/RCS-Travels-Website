"""Build RCS Allo: static instances of Allo (OFL) tuned to match PP Mori.

Settings found by comparing against PP Mori: roundness 0 (sharp, like Mori),
optical size 14 (Allo's text design, Mori is a single static design), default
glyph shapes (double-storey a), no scaling (widths then match Mori within ~1%).
Regular is cut at wght 382 and SemiBold at 560, where Allo's stems equal PP Mori Regular and SemiBold (0.083 / 0.118 em).
Obliques are the same outlines slanted 9 degrees, Allo's own oblique angle.
"""
import math, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen

src, out = sys.argv[1], sys.argv[2]
FAMILY = "RCS Allo"
CUTS = [("Light", 300, 300), ("Regular", 382, 400), ("SemiBold", 560, 600), ("Bold", 700, 700), ("Black", 900, 900)]
SLANT = 9.0

def rename(font, style, weight_class, italic):
    sub = style if not italic else ("Italic" if style == "Regular" else f"{style} Italic")
    ps = f"RCSAllo-{style}{'Italic' if italic else ''}"
    full = f"{FAMILY} {sub}"
    name = font["name"]
    keep = {0, 7, 8, 9, 11, 12, 13, 14}  # copyright, trademark, designer, urls, license
    name.names = [n for n in name.names if n.nameID in keep]
    legacy_family = FAMILY if style in ("Regular", "Bold") else f"{FAMILY} {style}"
    legacy_sub = ("Bold " if style == "Bold" else "") + ("Italic" if italic else "Regular")
    legacy_sub = legacy_sub.strip() if style == "Bold" and not italic else legacy_sub
    if style == "Bold" and not italic: legacy_sub = "Bold"
    for nid, val in {1: legacy_family, 2: legacy_sub, 3: f"{ps};RCS-modified-Allo-1.2.3", 4: full, 6: ps, 16: FAMILY, 17: sub}.items():
        name.setName(val, nid, 3, 1, 0x409)
    name.setName("RCS Allo is a modified version of Allo 1.2.3 (SIL OFL 1.1): roundness 0, optical size 14, static instances.", 10, 3, 1, 0x409)
    os2 = font["OS/2"]; os2.usWeightClass = weight_class
    fs = os2.fsSelection & ~0b1100001  # clear ITALIC(0), BOLD(5), REGULAR(6)
    if italic: fs |= 1
    if style == "Bold": fs |= 1 << 5
    if style == "Regular" and not italic: fs |= 1 << 6
    os2.fsSelection = fs
    mac = 0
    if style == "Bold": mac |= 1
    if italic: mac |= 2
    font["head"].macStyle = mac
    font["post"].italicAngle = -SLANT if italic else 0.0

def slant(font):
    glyf = font["glyf"]; gs = font.getGlyphSet(); hmtx = font["hmtx"]
    t = math.tan(math.radians(SLANT))
    new = {}
    for gname in font.getGlyphOrder():
        pen = TTGlyphPen(gs)
        gs[gname].draw(TransformPen(pen, (1, 0, t, 1, 0, 0)))  # x' = x + y*tan
        new[gname] = pen.glyph()
    for gname, g in new.items():
        glyf[gname] = g
        g.recalcBounds(glyf)
        adv, _ = hmtx[gname]
        hmtx[gname] = (adv, getattr(g, "xMin", 0))
    font["hhea"].caretSlopeRise = 1000
    font["hhea"].caretSlopeRun = round(1000 * t)

os.makedirs(os.path.join(out, "ttf"), exist_ok=True)
os.makedirs(os.path.join(out, "woff2"), exist_ok=True)
for style, wght, wclass in CUTS:
    for italic in (False, True):
        f = TTFont(src)
        inst = instantiateVariableFont(f, {"wght": wght, "ROND": 0, "opsz": 14}, updateFontNames=False)
        if italic: slant(inst)
        rename(inst, style, wclass, italic)
        base = f"RCSAllo-{style}{'Italic' if italic else ''}"
        ttf = os.path.join(out, "ttf", base + ".ttf"); inst.save(ttf)
        w = TTFont(ttf); w.flavor = "woff2"; w.save(os.path.join(out, "woff2", base + ".woff2"))
        print(base, os.path.getsize(ttf)//1024, "KB ttf,", os.path.getsize(os.path.join(out, "woff2", base + ".woff2"))//1024, "KB woff2")
