#!/usr/bin/env python3
"""Parchi WRITING pose — drawn with the canonical PIL builder (no AI drift).
Spec (user, 2026-12-06): bill held IN FRONT in one hand, pencil in the other,
looking AT the bill, THINKING emotion (flat mouth, pupils down-right)."""
from PIL import Image, ImageDraw
import math, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_characters5 import SD, INK, EM, WHITE, EDGE
from build_parchi_v2 import parchi_v2

SS = 3
W, H = 500, 560
im = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
d = SD(ImageDraw.Draw(im, "RGBA"), SS)

# Base character: thinking face, pupils down-right toward the bill, arms tucked
# (real arms are drawn over the body below so they can hold the bill in front).
parchi_v2(d, 250, 92, 252, eyes="thinking", mouth="flat",
          armL=(-30, 20), armR=(-30, 20), pupil=(10, 7))

# The stock flat mouth reads sad — cover it and draw a shorter, concentrated
# thinking mouth; with the pupils turned down-right it reads as focus, not sorrow.
d.rectangle([226, 272, 274, 292], fill=WHITE)
d.line([240, 282, 260, 282], fill=INK, width=5)

GREY = (168, 178, 170)
DARKGREY = (120, 130, 124)

# ---- The bill (own layer, slight tilt, pasted IN FRONT of the body) ----
BW, BH = 172, 122
bill = Image.new("RGBA", (BW * SS, BH * SS), (0, 0, 0, 0))
bd = SD(ImageDraw.Draw(bill, "RGBA"), SS)
bd.rounded_rectangle([3, 3, BW - 3, BH - 14], 8, fill=WHITE, outline=DARKGREY, width=2)
# header bar + writing lines
bd.rounded_rectangle([16, 14, 74, 24], 4, fill=GREY)
for i, yy in enumerate((40, 56, 72, 88)):
    bd.line([16, yy, BW - 16 - (18 if i % 2 else 0), yy], fill=GREY, width=4)
# zigzag tear at the bottom
teeth = 7
step = (BW - 8) / teeth
for i in range(teeth):
    x = 4 + i * step
    bd.polygon([(x, BH - 16), (x + step, BH - 16), (x + step / 2, BH - 4)], fill=WHITE)
bill_r = bill.resize((BW * SS, BH * SS)).rotate(4, resample=Image.BICUBIC, expand=True)
im.alpha_composite(bill_r, (int(178 * SS), int(392 * SS)))

d = SD(ImageDraw.Draw(im, "RGBA"), SS)  # fresh draw layer over the pasted bill

# ---- Arms over the body, reaching to the bill ----
d.line([132, 302, 158, 356, 205, 402], fill=INK, width=7, joint="curve")   # left arm -> bill top-left
d.line([368, 302, 360, 348, 344, 386], fill=INK, width=7, joint="curve")   # right arm -> pencil grip

# ---- Writing squiggles on the bill, just left of the pencil tip ----
for yy, x1, x2 in ((428, 268, 308), (442, 276, 300)):
    pts = []
    for x in range(x1, x2 + 1, 6):
        pts.append((x, yy + (2 if (x // 6) % 2 else -2)))
    d.line(pts, fill=DARKGREY, width=3, joint="curve")

# ---- The pencil (tip on the bill at ~(320, 420), body up-right) ----
tip = (320, 420)
ang = math.radians(-58)           # up and to the right
ux, uy = math.cos(ang), math.sin(ang)
px, py = -uy, ux                  # perpendicular

def seg(p1, p2, half_w, fill, outline=None):
    pts = [(p1[0] + px * half_w, p1[1] + py * half_w),
           (p2[0] + px * half_w, p2[1] + py * half_w),
           (p2[0] - px * half_w, p2[1] - py * half_w),
           (p1[0] - px * half_w, p1[1] - py * half_w)]
    d.polygon(pts, fill=fill, outline=outline)

def at(dist):  # point along the pencil axis from the tip
    return (tip[0] + ux * dist, tip[1] + uy * dist)

# graphite point + wood cone
p_tip, p_wood, p_body = at(0), at(13), at(30)
d.polygon([p_tip,
           (p_wood[0] + px * 5.5, p_wood[1] + py * 5.5),
           (p_wood[0] - px * 5.5, p_wood[1] - py * 5.5)], fill=INK)
seg(p_wood, p_body, 7.5, (243, 205, 150))
# yellow body
p_end = at(118)
seg(p_body, p_end, 7.5, (245, 184, 61), outline=(180, 110, 10))
# ferrule + eraser
p_er = at(130)
seg(p_end, p_er, 7.5, (178, 186, 192))
p_top = at(142)
seg(p_er, p_top, 7, (240, 130, 140))

# ---- Hands on top (holding the bill / gripping the pencil) ----
for hx, hy in ((205, 402), (344, 386)):
    r = 12
    d.ellipse([hx - r, hy - r, hx + r, hy + r], fill=WHITE, outline=INK, width=3)

out = pathlib.Path(__file__).parent / "parchi" / "parchi_writing.png"
im.resize((W, H), Image.LANCZOS).save(out)
# cream preview for chat (transparent PNG is hard to view on white)
prev = Image.new("RGB", (W, H), (247, 244, 236))
prev.paste(im.resize((W, H), Image.LANCZOS), (0, 0), im.resize((W, H), Image.LANCZOS))
prev.save(pathlib.Path(__file__).parent / "parchi" / "parchi_writing_preview.png")
print("saved", out)
