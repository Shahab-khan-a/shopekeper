#!/usr/bin/env python3
"""HISTORY (populated still + empty state with Parchi) and DAY-END (animated).
History populated = utility screen, no character. Empty state = Parchi present, hero size.
Day-End = sleepy Parchi's big moment: evening emerald scene, day summary, forgiving goal
line, shareable report, slow wave + rising Zzz + twinkling stars."""
from PIL import Image, ImageDraw, ImageFont
import math, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_parchi_v2 import parchi_v2
from build_characters5 import SD

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/sequence"
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
DJB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def F(p, s): return ImageFont.truetype(p, s)
PAPER = (247, 244, 236); INK = (18, 33, 27); MUT = (92, 114, 104)
EM = (5, 150, 105); EMD = (4, 54, 42); EMM = (6, 95, 70); GOLD = (245, 184, 61)
CARDL = (231, 226, 212); WHITE = (255, 255, 255); CREAM = (254, 243, 199)
BROWN = (146, 64, 14); MINT = (167, 243, 208); PDIM = (233, 251, 243)
AMBER = (217, 119, 6)
SS = 2
W, H = 540, 1120

def grad(w, h, top, bot):
    im = Image.new("RGB", (w, h)); dd = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1)
        dd.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    return im

def nav(d, active):
    d.rectangle([0, 1032 * SS, W * SS, H * SS], fill=WHITE)
    d.line([0, 1032 * SS, W * SS, 1032 * SS], fill=CARDL, width=2 * SS)
    for i, (g, lab) in enumerate([("●", "Home"), ("○", "Products"), ("", ""), ("○", "Khata"), ("○", "History")]):
        x = (62 + i * 104) * SS
        col = EM if lab == active else MUT
        if i == 2:
            d.ellipse([x - 32 * SS, 1006 * SS, x + 32 * SS, 1070 * SS], fill=EM)
            d.text((x, 1038 * SS), "+", font=F(DJB, 34 * SS), fill=WHITE, anchor="mm")
        else:
            d.text((x, 1052 * SS), g, font=F(DJB, 17 * SS), fill=col, anchor="mm")
            d.text((x, 1078 * SS), lab, font=F(B if col == EM else R, 15 * SS), fill=col, anchor="ma")

# ---------------- HISTORY ----------------
def history():
    im = Image.new("RGB", (W * SS, H * SS), PAPER)
    d = ImageDraw.Draw(im, "RGBA")
    d.text((28 * SS, 42 * SS), "History", font=F(B, 32 * SS), fill=INK)
    d.text((28 * SS, 88 * SS), "Aaj · 2 December", font=F(R, 20 * SS), fill=MUT)
    d.rounded_rectangle([28 * SS, 140 * SS, (W - 28) * SS, 226 * SS], 16 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
    d.text((52 * SS, 162 * SS), "AAJ KI BIKRI", font=F(B, 17 * SS), fill=MUT)
    d.text((52 * SS, 186 * SS), "Rs. 7,710", font=F(B, 28 * SS), fill=INK)
    d.text(((W - 52) * SS, 196 * SS), "38 bills · munafa Rs. 800", font=F(R, 18 * SS), fill=MUT, anchor="ra")
    rows = [("#128", "Cash", "Rs. 1,770", "2:41 PM", EM),
            ("#127", "Khata · Imran Sheikh", "Rs. 640", "1:15 PM", AMBER),
            ("#126", "Cash", "Rs. 320", "12:58 PM", EM),
            ("#125", "Cash", "Rs. 2,150", "12:20 PM", EM),
            ("#124", "Split · Cash + Khata", "Rs. 980", "11:47 AM", AMBER),
            ("#123", "Cash", "Rs. 455", "11:02 AM", EM)]
    y = 254 * SS
    for no, kind, amt, tm, kc in rows:
        d.rounded_rectangle([28 * SS, y, (W - 28) * SS, y + 96 * SS], 16 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
        d.text((52 * SS, y + 18 * SS), f"Bill {no}", font=F(B, 21 * SS), fill=INK)
        d.text((52 * SS, y + 54 * SS), kind, font=F(R, 18 * SS), fill=kc)
        d.text(((W - 52) * SS, y + 18 * SS), amt, font=F(B, 22 * SS), fill=INK, anchor="ra")
        d.text(((W - 52) * SS, y + 56 * SS), tm, font=F(R, 17 * SS), fill=MUT, anchor="ra")
        y += 112 * SS
    d.text((270 * SS, y + 8 * SS), "Kal · 41 bills · Rs. 8,240", font=F(R, 18 * SS), fill=MUT, anchor="ma")
    nav(d, "History")
    return im.resize((W, H), Image.LANCZOS)

def history_empty():
    im = Image.new("RGB", (W * SS, H * SS), PAPER)
    d = ImageDraw.Draw(im, "RGBA"); sd = SD(d, SS)
    d.text((28 * SS, 42 * SS), "History", font=F(B, 32 * SS), fill=INK)
    d.text((28 * SS, 88 * SS), "Aaj · 2 December", font=F(R, 20 * SS), fill=MUT)
    parchi_v2(sd, 270, 240, 210, eyes="open", mouth="smile", armR=(56, 0))
    d.text((270 * SS, 620 * SS), "Abhi koi bill nahi", font=F(B, 30 * SS), fill=INK, anchor="ma")
    d.text((270 * SS, 668 * SS), "Pehla bill banayein — Parchi tayyar khara hai.", font=F(R, 20 * SS), fill=MUT, anchor="ma")
    d.rounded_rectangle([140 * SS, 736 * SS, 400 * SS, 804 * SS], 16 * SS, fill=EM)
    d.text((270 * SS, 770 * SS), "New Bill  +", font=F(B, 22 * SS), fill=WHITE, anchor="mm")
    nav(d, "History")
    return im.resize((W, H), Image.LANCZOS)

# ---------------- DAY-END ----------------
STARS = [(60, 90), (150, 50), (430, 70), (490, 140), (90, 200), (470, 230), (200, 40), (340, 60)]
def dayend_frame(t, NF=36):
    im = grad(W * SS, H * SS, (3, 40, 30), EMD)
    d = ImageDraw.Draw(im, "RGBA"); sd = SD(d, SS)
    ph = t / NF * 2 * math.pi
    for i, (sx, sy) in enumerate(STARS):
        a = int(120 + 100 * math.sin(ph * 2 + i * 1.7))
        r = (3 if i % 3 else 4) * SS
        d.ellipse([sx * SS - r, sy * SS - r, sx * SS + r, sy * SS + r], fill=(255, 244, 190, max(40, a)))
    d.text((270 * SS, 52 * SS), "Din Khatam", font=F(B, 34 * SS), fill=CREAM, anchor="ma")
    d.text((270 * SS, 104 * SS), "Dukaan band karne ka waqt", font=F(R, 20 * SS), fill=MINT, anchor="ma")
    bob = int(3 * math.sin(ph * 0.8))
    wave = math.sin(ph * 2.2)
    parchi_v2(sd, 270, 168 + bob, 188, eyes="sleepy", mouth="o",
              armL=(40, -58 + int(wave * 14)), armR=(44, 30), prop="zzz", wave=wave)
    # summary card
    d.rounded_rectangle([28 * SS, 520 * SS, (W - 28) * SS, 800 * SS], 20 * SS, fill=(255, 251, 244))
    rows = [("Kul bikri", "Rs. 7,710"), ("Munafa", "Rs. 800"), ("Bills", "38"),
            ("Khata diya", "Rs. 640"), ("Khata wasool", "Rs. 300")]
    y = 548 * SS
    for lab, val in rows:
        d.text((56 * SS, y), lab, font=F(R, 21 * SS), fill=MUT)
        d.text(((W - 56) * SS, y), val, font=F(B, 21 * SS), fill=INK, anchor="ra")
        y += 48 * SS
    d.text((270 * SS, 822 * SS), "Goal ka 64% — koi baat nahi, kal phir koshish.", font=F(R, 19 * SS), fill=PDIM, anchor="ma")
    d.text((270 * SS, 854 * SS), "Shabash, Ahmed Bhai.", font=F(B, 21 * SS), fill=CREAM, anchor="ma")
    d.rounded_rectangle([52 * SS, 906 * SS, 488 * SS, 974 * SS], 16 * SS, fill=(37, 211, 102))
    d.text((270 * SS, 940 * SS), "Din ki report WhatsApp karein", font=F(B, 20 * SS), fill=WHITE, anchor="mm")
    d.rounded_rectangle([52 * SS, 990 * SS, 488 * SS, 1058 * SS], 16 * SS, outline=CREAM, width=2 * SS)
    d.text((270 * SS, 1024 * SS), "Dukaan Band — Kal Milenge", font=F(B, 20 * SS), fill=CREAM, anchor="mm")
    return im.resize((W, H), Image.LANCZOS)

history().save(OUT / "history_still.png")
history_empty().save(OUT / "history_empty.png")
frames = [dayend_frame(t) for t in range(36)]
frames[0].save(OUT / "dayend.gif", save_all=True, append_images=frames[1:], duration=83, loop=0)
frames[12].save(OUT / "dayend_still.png")
print("history + dayend done:", (OUT / "dayend.gif").stat().st_size // 1024, "KB gif")
