#!/usr/bin/env python3
"""The Keeper — animated proof. Three moods side by side (idle / celebrate / sleepy),
drawn frame-by-frame with PIL from the same vector shapes as the static frames."""
from PIL import Image, ImageDraw, ImageFont
import math, pathlib

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/sequence"
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
DJB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def F(p, s): return ImageFont.truetype(p, s)
INK = (18, 33, 27); EM = (5, 150, 105); GOLD = (245, 184, 61); WHITE = (255, 255, 255)
PAPER = (247, 244, 236); MUT = (92, 114, 104)

def keeper(d, cx, cy, s=1.0, eyes="open", mouth="smile", armL=0.0, armR=0.0, squash=1.0):
    w = int(120 * s); h = int(148 * s * squash)
    x0, y0 = cx - w // 2, cy - h // 2
    # arms (behind body)
    for side, ang in ((-1, armL), (1, armR)):
        ax = cx + side * (w // 2)
        ex = ax + side * int(30 * s * math.cos(ang)); ey = cy + int(6 * s) - int(34 * s * math.sin(ang))
        d.line([ax, cy + int(4 * s), ex, ey], fill=INK, width=max(2, int(7 * s)))
        d.ellipse([ex - int(8 * s), ey - int(8 * s), ex + int(8 * s), ey + int(8 * s)], fill=WHITE, outline=INK, width=max(1, int(2 * s)))
    # awning
    for i in range(5):
        col = EM if i % 2 == 0 else WHITE
        d.rounded_rectangle([x0 + i * w // 5, y0 - int(20 * s), x0 + (i + 1) * w // 5, y0 + int(6 * s)], int(6 * s), fill=col, outline=(200, 210, 200))
    # body
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h - int(11 * s)], int(13 * s), fill=WHITE, outline=(210, 218, 210))
    step = w // 6
    for i in range(6):
        d.polygon([(x0 + i * step, y0 + h - int(11 * s)), (x0 + (i + 1) * step, y0 + h - int(11 * s)),
                   (x0 + i * step + step // 2, y0 + h)], fill=WHITE)
    ey_y = y0 + int(56 * s * squash)
    for ex in (cx - int(26 * s), cx + int(26 * s)):
        if eyes == "open":
            er = int(9 * s)
            d.ellipse([ex - er, ey_y - er, ex + er, ey_y + er], fill=INK)
            d.ellipse([ex - er + 3, ey_y - er + 2, ex - er + 8, ey_y - er + 7], fill=WHITE)
        elif eyes == "closed":
            d.arc([ex - int(10 * s), ey_y - int(6 * s), ex + int(10 * s), ey_y + int(8 * s)], 0, 180, fill=INK, width=max(2, int(4 * s)))
        elif eyes == "happy":
            d.arc([ex - int(10 * s), ey_y - int(8 * s), ex + int(10 * s), ey_y + int(8 * s)], 180, 360, fill=INK, width=max(2, int(4 * s)))
        elif eyes == "sleepy":
            d.line([ex - int(10 * s), ey_y, ex + int(10 * s), ey_y], fill=INK, width=max(2, int(4 * s)))
    my = y0 + int(78 * s * squash)
    if mouth == "smile":
        d.arc([cx - int(20 * s), my - int(14 * s), cx + int(20 * s), my + int(16 * s)], 15, 165, fill=INK, width=max(2, int(4 * s)))
    elif mouth == "open":
        d.pieslice([cx - int(17 * s), my - int(6 * s), cx + int(17 * s), my + int(24 * s)], 0, 180, fill=INK)
    elif mouth == "o":
        d.ellipse([cx - int(8 * s), my, cx + int(8 * s), my + int(16 * s)], outline=INK, width=max(2, int(3 * s)))
    d.text((cx, y0 + int(112 * s * squash)), "Rs.", font=F(B, int(19 * s)), fill=EM, anchor="ma")

PW, PH = 320, 400
NF = 48  # 4 seconds at 12fps
frames = []
for t in range(NF):
    im = Image.new("RGB", (PW * 3, PH), PAPER)
    d = ImageDraw.Draw(im)
    ph = t / NF * 2 * math.pi
    # ---- Panel A: IDLE (breathing bob + blink) ----
    bob = int(4 * math.sin(ph))
    blink = (14 <= t <= 16) or (38 <= t <= 40)
    keeper(d, PW // 2, 190 + bob, 1.0, eyes="closed" if blink else "open",
           armL=0.15 + 0.05 * math.sin(ph), armR=0.15 + 0.05 * math.cos(ph))
    d.text((PW // 2, 330), "IDLE", font=F(B, 20), fill=INK, anchor="ma")
    d.text((PW // 2, 358), "breathing · blinks · alive", font=F(R, 15), fill=MUT, anchor="ma")
    # ---- Panel B: CELEBRATE (hop + coin) ----
    hop = 0
    if 8 <= t <= 26:
        hop = -int(22 * math.sin((t - 8) / 18 * math.pi))
    cel = 8 <= t <= 30
    cx2 = PW + PW // 2
    keeper(d, cx2, 190 + hop, 1.0, eyes="happy" if cel else "open", mouth="open" if cel else "smile",
           armL=1.15 if cel else 0.15, armR=1.15 if cel else 0.15, squash=0.94 if t in (6, 7, 27, 28) else 1.0)
    if 12 <= t <= 30:
        cy2 = 62 + int(3 * math.sin(ph * 2))
        d.ellipse([cx2 - 20, cy2 - 20, cx2 + 20, cy2 + 20], fill=GOLD, outline=(217, 119, 6), width=3)
        d.text((cx2, cy2), "Rs", font=F(B, 16), fill=(58, 39, 3), anchor="mm")
        for sx, sy in ((cx2 - 44, cy2 - 8), (cx2 + 46, cy2 + 6), (cx2 + 30, cy2 - 30)):
            d.text((sx, sy), "+", font=F(DJB, 18), fill=(217, 119, 6), anchor="mm")
    d.text((cx2, 330), "CELEBRATE", font=F(B, 20), fill=INK, anchor="ma")
    d.text((cx2, 358), "bill saved · bohani · milestones", font=F(R, 15), fill=MUT, anchor="ma")
    # ---- Panel C: SLEEPY (sway + Zzz) ----
    cx3 = 2 * PW + PW // 2
    sway = int(3 * math.sin(ph * 0.5))
    keeper(d, cx3 + sway, 192, 1.0, eyes="sleepy", mouth="o" if t % 24 < 12 else "smile",
           armL=0.05, armR=0.05)
    for k in range(3):
        zp = ((t * 1.6 + k * 16) % 48) / 48
        zx = cx3 + 62 + int(16 * zp); zy = 108 - int(52 * zp)
        d.text((zx, zy), "Z", font=F(B, int(14 + 12 * zp)), fill=(5, 150, 105), anchor="mm")
    d.text((cx3, 330), "SLEEPY", font=F(B, 20), fill=INK, anchor="ma")
    d.text((cx3, 358), "day-end · closing time", font=F(R, 15), fill=MUT, anchor="ma")
    for px in (PW, 2 * PW):
        d.line([px, 30, px, PH - 30], fill=(225, 220, 205), width=2)
    frames.append(im)

frames[0].save(OUT / "keeper_anim.gif", save_all=True, append_images=frames[1:], duration=83, loop=0)
print("gif saved:", (OUT / "keeper_anim.gif").stat().st_size // 1024, "KB")
