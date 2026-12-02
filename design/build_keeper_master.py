#!/usr/bin/env python3
"""Our Keeper, re-rendered as the master: drawn at 4x and downscaled (supersampled)
so every edge — hands, awning scallops, mouth — is crisp. This is the design that
goes into Flow as the reference for all emotion clips."""
from PIL import Image, ImageDraw, ImageFont
import pathlib

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design"
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
def F(p, s): return ImageFont.truetype(p, s)
S = 4                      # supersample factor
W = 1024 * S
INK = (23, 36, 30); EM = (4, 148, 100); EMD = (3, 110, 74)
PAPER = (247, 244, 236); WHITE = (255, 255, 255)
GREY = (203, 213, 208); BLUSH = (244, 164, 155)

im = Image.new("RGB", (W, W), PAPER)
d = ImageDraw.Draw(im, "RGBA")
cx = W // 2
bw, bh = 470 * S, 520 * S            # body size
bx0, by0 = cx - bw // 2, int(300 * S)  # body top (below awning)
bx1, by1 = bx0 + bw, by0 + bh

# ---- arms + hands (behind body) ----
def arm(side, up=True):
    sx = bx0 + 14 * S if side < 0 else bx1 - 14 * S
    sy = by0 + 190 * S
    ex = sx + side * 92 * S
    ey = sy - (86 * S if up else -6 * S)
    d.line([sx, sy, ex, ey], fill=INK, width=34 * S)
    # mitten hand: white circle + thumb, ink outline
    r = 40 * S
    d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=WHITE, outline=INK, width=7 * S)
    tr = 17 * S
    tx, ty = ex - side * 26 * S, ey - 30 * S
    d.ellipse([tx - tr, ty - tr, tx + tr, ty + tr], fill=WHITE, outline=INK, width=6 * S)
arm(-1, up=True)    # left hand raised, waving
arm(1, up=False)    # right hand resting

# ---- receipt body (zigzag drawn first, body laid over its roots) ----
step = bw // 7
for i in range(7):
    x = bx0 + i * step
    tip = (x + step // 2, by1 + 16 * S)
    d.polygon([(x, by1 - 44 * S), (x + step, by1 - 44 * S), tip], fill=WHITE)
    d.line([(x, by1 - 42 * S), tip], fill=INK, width=5 * S)
    d.line([tip, (x + step, by1 - 42 * S)], fill=INK, width=5 * S)
d.rounded_rectangle([bx0, by0, bx1, by1 - 20 * S], 26 * S, fill=WHITE, outline=INK, width=7 * S)
d.rectangle([bx0 + 8 * S, by1 - 30 * S, bx1 - 8 * S, by1 - 16 * S], fill=WHITE)
d.line([bx0 + 3 * S, by1 - 46 * S, bx0 + 3 * S, by1 - 18 * S], fill=INK, width=6 * S)
d.line([bx1 - 3 * S, by1 - 46 * S, bx1 - 3 * S, by1 - 18 * S], fill=INK, width=6 * S)

# ---- awning (shop canopy): striped tabs, round scalloped bottoms ----
aw_h = 104 * S
aw_y0 = by0 - aw_h + 20 * S
seg = bw // 6
for i in range(6):
    x = bx0 + i * seg
    col = EM if i % 2 == 0 else WHITE
    d.rectangle([x, aw_y0, x + seg, aw_y0 + aw_h - 24 * S], fill=col)
    d.ellipse([x, aw_y0 + aw_h - 48 * S, x + seg, aw_y0 + aw_h], fill=col)
    d.arc([x, aw_y0 + aw_h - 48 * S, x + seg, aw_y0 + aw_h], 0, 180, fill=INK, width=4 * S)
    if i > 0:
        d.line([x, aw_y0 + 6 * S, x, aw_y0 + aw_h - 26 * S], fill=(0, 0, 0, 30), width=3 * S)
d.rounded_rectangle([bx0 - 10 * S, aw_y0 - 12 * S, bx1 + 10 * S, aw_y0 + 16 * S], 12 * S, fill=INK)

# ---- face ----
ey_y = by0 + 128 * S
for ex in (cx - 88 * S, cx + 88 * S):
    d.arc([ex - 34 * S, ey_y - 108 * S, ex + 34 * S, ey_y - 62 * S], 200, 340, fill=INK, width=9 * S)  # brow
    er = 37 * S
    d.ellipse([ex - er, ey_y - er, ex + er, ey_y + er], fill=INK)
    hr = 12 * S
    d.ellipse([ex - 16 * S, ey_y - 20 * S, ex - 16 * S + 2 * hr, ey_y - 20 * S + 2 * hr], fill=WHITE)
    d.ellipse([ex + 8 * S, ey_y + 8 * S, ex + 20 * S, ey_y + 20 * S], fill=WHITE)
for bx in (cx - 158 * S, cx + 158 * S):   # blush
    d.ellipse([bx - 30 * S, ey_y + 52 * S, bx + 30 * S, ey_y + 76 * S], fill=BLUSH + (150,))
d.arc([cx - 42 * S, ey_y + 34 * S, cx + 42 * S, ey_y + 96 * S], 15, 165, fill=INK, width=10 * S)  # smile

# ---- receipt detail: faint lines + Rs. + barcode ----
ly = by0 + 268 * S
d.rounded_rectangle([bx0 + 52 * S, ly, bx0 + 268 * S, ly + 13 * S], 6 * S, fill=GREY)
d.rounded_rectangle([bx0 + 300 * S, ly, bx1 - 52 * S, ly + 13 * S], 6 * S, fill=GREY)
d.text((cx, by0 + 300 * S), "Rs.", font=F(B, 118 * S), fill=EM, anchor="ma")
ly2 = by1 - 104 * S
d.rounded_rectangle([bx0 + 52 * S, ly2, cx - 118 * S, ly2 + 12 * S], 6 * S, fill=GREY)
d.rounded_rectangle([bx0 + 52 * S, ly2 + 30 * S, cx - 150 * S, ly2 + 42 * S], 6 * S, fill=GREY)
bxb = bx1 - 158 * S
import random
random.seed(7)
for i in range(13):
    wbar = random.choice([3, 5, 8]) * S
    d.rectangle([bxb, ly2 - 4 * S, bxb + wbar, ly2 + 44 * S], fill=(120, 130, 124))
    bxb += wbar + 5 * S

im = im.resize((1024, 1024), Image.LANCZOS)
im.save(OUT / "keeper_master_ours.png")
im.resize((2048, 2048), Image.LANCZOS).save(OUT / "keeper_master_ours_2k.png")
print("master saved")
