"""Vettorializza un disegno al tratto (alpha) in SVG: upscale 4x, soglia, potrace."""
import sys
import numpy as np
from PIL import Image, ImageFilter
import potrace

src, out, color = sys.argv[1], sys.argv[2], sys.argv[3]
SCALE = 4
im = Image.open(src).convert('RGBA')
alpha = im.getchannel('A')
w, h = alpha.size
big = alpha.resize((w * SCALE, h * SCALE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
mask = np.array(big) <= 110  # potracer traccia i pixel False
bmp = potrace.Bitmap(mask)
plist = bmp.trace(turdsize=6, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.4)
parts = []
for curve in plist:
    fs = curve.start_point
    d = [f"M{fs.x:.1f},{fs.y:.1f}"]
    for seg in curve.segments:
        if seg.is_corner:
            d.append(f"L{seg.c.x:.1f},{seg.c.y:.1f}L{seg.end_point.x:.1f},{seg.end_point.y:.1f}")
        else:
            d.append(f"C{seg.c1.x:.1f},{seg.c1.y:.1f} {seg.c2.x:.1f},{seg.c2.y:.1f} {seg.end_point.x:.1f},{seg.end_point.y:.1f}")
    d.append("Z")
    parts.append("".join(d))
W, H = w * SCALE, h * SCALE
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><path fill="{color}" fill-rule="evenodd" d="{"".join(parts)}"/></svg>'
open(out, 'w').write(svg)
print(out, len(svg))
