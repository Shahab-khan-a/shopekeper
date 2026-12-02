#!/usr/bin/env python3
"""First HOME screen with the chosen ClipX set in — animated proof.
Morning: ClipX waves once beside the greeting, then settles to idle (bob + blink).
The day-goal bar fills on open. A concerned micro ClipX watches the low-stock card."""
from PIL import Image, ImageDraw, ImageFont
import math, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_clipx import clipx

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/sequence"
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
DJB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def F(p, s): return ImageFont.truetype(p, s)
PAPER = (247, 244, 236); INK = (18, 33, 27); MUT = (92, 114, 104)
EM = (5, 150, 105); EMD = (4, 54, 42); EMM = (6, 95, 70); GOLD = (245, 184, 61)
CARDL = (231, 226, 212); WHITE = (255, 255, 255); CREAM = (254, 243, 199)
BROWN = (146, 64, 14); MINT = (167, 243, 208); PDIM = (233, 251, 243)
SS = 2
W, H = 540 * SS, 1120 * SS

def grad(w, h, top, bot):
    im = Image.new("RGB", (w, h)); dd = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1)
        dd.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    return im

def frame(t, NF=36):
    im = Image.new("RGB", (W, H), PAPER)
    ph = t / NF * 2 * math.pi
    # hero gradient card (static paste)
    hero = grad(W - 56 * SS, 296 * SS, EMD, EMM)
    mask = Image.new("L", hero.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, hero.size[0], hero.size[1]], 20 * SS, fill=255)
    im.paste(hero, (28 * SS, 168 * SS), mask)
    d = ImageDraw.Draw(im, "RGBA")
    # greeting
    d.text((28 * SS, 42 * SS), "Assalam-o-Alaikum,", font=F(R, 22 * SS), fill=MUT)
    d.text((28 * SS, 72 * SS), "Ahmed Bhai", font=F(B, 33 * SS), fill=INK)
    d.text((28 * SS, 118 * SS), "Khan General Store", font=F(R, 21 * SS), fill=MUT)
    # ClipX greeting mini: waves ~first 1.6s, then idle; blinks; gentle bob
    bob = int(3 * SS * math.sin(ph))
    waving = t < 19
    blink = t in (24, 25, 33, 34)
    if waving:
        osc = 0.22 * math.sin(ph * 6)
        clipx(d, 452 * SS, 18 * SS + bob, 96 * SS, eyes="open", mouth="smile",
              armL=(0.72, -0.72 + osc), armR=(1, 0.18), wave=math.sin(ph * 6))
    else:
        clipx(d, 452 * SS, 18 * SS + bob, 96 * SS, eyes="closed" if blink else "open",
              mouth="smile", armL=(1, 0.18), armR=(1, 0.18))
    # hero content
    d.text((52 * SS, 192 * SS), "TODAY'S SALES", font=F(B, 19 * SS), fill=MINT)
    d.text((52 * SS, 222 * SS), "Rs. 7,710", font=F(B, 54 * SS), fill=WHITE)
    d.text((52 * SS, 302 * SS), "Profit Rs. 800", font=F(R, 22 * SS), fill=PDIM)
    d.text(((W - 52 * SS), 302 * SS), "38 bills", font=F(R, 22 * SS), fill=PDIM, anchor="ra")
    prog = min(1.0, t / 14.0); prog = 1 - (1 - prog) ** 3
    track_w = W - 104 * SS
    d.rounded_rectangle([52 * SS, 356 * SS, 52 * SS + track_w, 380 * SS], 12 * SS, fill=(14, 116, 84))
    fill_w = int(track_w * 0.64 * prog)
    if fill_w > 24 * SS:
        d.rounded_rectangle([52 * SS, 356 * SS, 52 * SS + fill_w, 380 * SS], 12 * SS, fill=GOLD)
    d.text((52 * SS, 398 * SS), "64% of your Rs. 12,000 day goal — shabash!", font=F(R, 20 * SS), fill=PDIM)
    # bohani chip
    d.rounded_rectangle([28 * SS, 492 * SS, 302 * SS, 548 * SS], 28 * SS, fill=CREAM)
    d.ellipse([50 * SS, 511 * SS, 64 * SS, 525 * SS], fill=(217, 119, 6))
    d.text((176 * SS, 520 * SS), "Pehli Bohani done", font=F(B, 19 * SS), fill=BROWN, anchor="mm")
    # quick actions
    for i, (glyph, lab) in enumerate([("+", "New Bill"), ("=", "Khata"), ("#", "Stock")]):
        gx = (28 + i * 168) * SS
        d.rounded_rectangle([gx, 576 * SS, gx + 152 * SS, 692 * SS], 16 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
        d.text((gx + 76 * SS, 614 * SS), glyph, font=F(DJB, 30 * SS), fill=EM, anchor="mm")
        d.text((gx + 76 * SS, 662 * SS), lab, font=F(B, 19 * SS), fill=INK, anchor="ma")
    # khata card
    d.rounded_rectangle([28 * SS, 724 * SS, W - 28 * SS, 830 * SS], 16 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
    d.text((52 * SS, 748 * SS), "KHATA — TO COLLECT", font=F(B, 18 * SS), fill=MUT)
    d.text((52 * SS, 778 * SS), "Rs. 6,120", font=F(B, 30 * SS), fill=(217, 119, 6))
    d.text(((W - 52 * SS), 790 * SS), "9 customers", font=F(R, 19 * SS), fill=MUT, anchor="ra")
    # low stock card + concerned micro ClipX
    d.rounded_rectangle([28 * SS, 854 * SS, W - 28 * SS, 960 * SS], 16 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
    d.text((52 * SS, 878 * SS), "LOW STOCK", font=F(B, 18 * SS), fill=MUT)
    d.text((52 * SS, 908 * SS), "Sugar 5kg", font=F(B, 25 * SS), fill=INK)
    d.text((368 * SS, 916 * SS), "2 left", font=F(B, 21 * SS), fill=(185, 83, 9), anchor="ra")
    bob2 = int(2 * SS * math.sin(ph + 1))
    clipx(d, 452 * SS, 862 * SS + bob2, 56 * SS, eyes="concerned", mouth="flat",
          armL=(1, 0.1), armR=(1, 0.18), pupil=(3, 2))
    # tab bar
    d.rectangle([0, 1032 * SS, W, H], fill=WHITE)
    d.line([0, 1032 * SS, W, 1032 * SS], fill=CARDL, width=2 * SS)
    tabs = [("●", "Home", EM), ("○", "Products", MUT), ("", "", MUT), ("○", "Khata", MUT), ("○", "History", MUT)]
    for i, (g, lab, col) in enumerate(tabs):
        x = (62 + i * 104) * SS
        if i == 2:
            d.ellipse([x - 32 * SS, 1006 * SS, x + 32 * SS, 1070 * SS], fill=EM)
            d.text((x, 1038 * SS), "+", font=F(DJB, 34 * SS), fill=WHITE, anchor="mm")
        else:
            d.text((x, 1052 * SS), g, font=F(DJB, 17 * SS), fill=col, anchor="mm")
            d.text((x, 1078 * SS), lab, font=F(B if col == EM else R, 15 * SS), fill=col, anchor="ma")
    return im.resize((540, 1120), Image.LANCZOS)

frames = [frame(t) for t in range(36)]
frames[0].save(OUT / "screen2_home_clipx.gif", save_all=True, append_images=frames[1:], duration=83, loop=0)
frames[10].save(OUT / "screen2_home_clipx_still.png")
print("home gif:", (OUT / "screen2_home_clipx.gif").stat().st_size // 1024, "KB")
