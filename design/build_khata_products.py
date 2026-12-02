#!/usr/bin/env python3
"""KHATA + PRODUCTS screens (stills) with Parchi V2.
Khata: Parchi nods respectfully in the header; a concerned micro watches the overdue row.
Products: a thinking micro Parchi rides the search bar; low-stock row flagged in amber."""
from PIL import Image, ImageDraw, ImageFont
import pathlib, sys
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
AMBER = (217, 119, 6); AMBERT = (254, 243, 226); REDT = (254, 235, 235); RED = (185, 60, 48)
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
    tabs = [("●", "Home"), ("○", "Products"), ("", ""), ("○", "Khata"), ("○", "History")]
    for i, (g, lab) in enumerate(tabs):
        x = (62 + i * 104) * SS
        col = EM if lab == active else MUT
        if i == 2:
            d.ellipse([x - 32 * SS, 1006 * SS, x + 32 * SS, 1070 * SS], fill=EM)
            d.text((x, 1038 * SS), "+", font=F(DJB, 34 * SS), fill=WHITE, anchor="mm")
        else:
            d.text((x, 1052 * SS), g, font=F(DJB, 17 * SS), fill=col, anchor="mm")
            d.text((x, 1078 * SS), lab, font=F(B if col == EM else R, 15 * SS), fill=col, anchor="ma")

# ---------------- KHATA ----------------
def khata():
    im = Image.new("RGB", (W * SS, H * SS), PAPER)
    hero = grad((W - 56) * SS, 190 * SS, EMD, EMM)
    mask = Image.new("L", hero.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, hero.size[0], hero.size[1]], 20 * SS, fill=255)
    im.paste(hero, (28 * SS, 150 * SS), mask)
    d = ImageDraw.Draw(im, "RGBA"); sd = SD(d, SS)
    d.text((28 * SS, 42 * SS), "Khata", font=F(B, 32 * SS), fill=INK)
    d.text((28 * SS, 88 * SS), "Udhaar — sab hisaab mehfooz", font=F(R, 20 * SS), fill=MUT)
    parchi_v2(sd, 452, 16, 92, eyes="closed", mouth="smile", armL=(34, 34), armR=(34, 34))  # the respectful nod
    d.text((52 * SS, 176 * SS), "TOTAL TO COLLECT", font=F(B, 18 * SS), fill=MINT)
    d.text((52 * SS, 204 * SS), "Rs. 6,120", font=F(B, 44 * SS), fill=WHITE)
    d.text((52 * SS, 282 * SS), "9 customers · sab se purana 26 din", font=F(R, 19 * SS), fill=PDIM)
    rows = [("I", "Imran Sheikh", "Rs. 2,450", "12 din", False),
            ("F", "Fatima Noor", "Rs. 1,180", "3 din", False),
            ("B", "Bilal Ahmed", "Rs. 960", "26 din — overdue", True),
            ("S", "Sana Tariq", "Rs. 720", "1 din", False)]
    y = 372 * SS
    for mono, name, amt, days, over in rows:
        d.rounded_rectangle([28 * SS, y, (W - 28) * SS, y + 108 * SS], 16 * SS,
                            fill=REDT if over else WHITE, outline=(243, 199, 199) if over else CARDL, width=2 * SS)
        d.ellipse([48 * SS, y + 26 * SS, 104 * SS, y + 82 * SS], fill=CREAM if not over else (248, 205, 205))
        d.text((76 * SS, y + 54 * SS), mono, font=F(B, 24 * SS), fill=BROWN if not over else RED, anchor="mm")
        d.text((124 * SS, y + 22 * SS), name, font=F(B, 21 * SS), fill=INK)
        d.text((124 * SS, y + 58 * SS), days, font=F(R, 18 * SS), fill=RED if over else MUT)
        d.text(((W - 148 if over else W - 52) * SS, y + 40 * SS), amt, font=F(B, 22 * SS), fill=INK, anchor="ra")
        if over:
            parchi_v2(sd, 452, int(y / SS) - 2, 56, eyes="concerned", mouth="flat", armR=(52, 2), pupil=(3, 2))
        y += 124 * SS
    d.text((270 * SS, y + 6 * SS), "…aur 5 customers · Rs. 810", font=F(R, 18 * SS), fill=MUT, anchor="ma")
    d.rounded_rectangle([28 * SS, 924 * SS, (W - 28) * SS, 992 * SS], 16 * SS, fill=EM)
    d.text((270 * SS, 958 * SS), "+  Naya Customer", font=F(B, 21 * SS), fill=WHITE, anchor="mm")
    nav(d, "Khata")
    return im.resize((W, H), Image.LANCZOS)

# ---------------- PRODUCTS ----------------
def products():
    im = Image.new("RGB", (W * SS, H * SS), PAPER)
    d = ImageDraw.Draw(im, "RGBA"); sd = SD(d, SS)
    d.text((28 * SS, 42 * SS), "Stock", font=F(B, 32 * SS), fill=INK)
    d.text((28 * SS, 88 * SS), "124 items · kul value Rs. 48,300", font=F(R, 20 * SS), fill=MUT)
    d.rounded_rectangle([28 * SS, 140 * SS, (W - 28) * SS, 200 * SS], 14 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
    d.text((52 * SS, 170 * SS), "⌕", font=F(DJB, 24 * SS), fill=MUT, anchor="mm")
    d.text((84 * SS, 170 * SS), "Item dhoondhein…", font=F(R, 20 * SS), fill=MUT, anchor="lm")
    parchi_v2(sd, 452, 118, 58, eyes="thinking", mouth="flat", armR=(30, -52), pupil=(6, -4))
    rows = [("A", "Aata 10kg", "Rs. 850", "24 in stock", INK, False),
            ("S", "Sugar 5kg", "Rs. 475", "2 left — low!", AMBER, True),
            ("C", "Chai Patti 250g", "Rs. 240", "18 in stock", INK, False),
            ("S", "Sabun (3 pack)", "Rs. 125", "Khatam — 0", RED, True),
            ("B", "Biscuit Family Pack", "Rs. 80", "36 in stock", INK, False),
            ("D", "Daal Chana 1kg", "Rs. 310", "12 in stock", INK, False)]
    y = 228 * SS
    for mono, name, price, stock, scol, flag in rows:
        d.rounded_rectangle([28 * SS, y, (W - 28) * SS, y + 104 * SS], 16 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
        tint = [(254, 243, 199), (219, 234, 254), (254, 226, 226), (220, 252, 231), (237, 233, 254), (255, 237, 213)][rows.index((mono, name, price, stock, scol, flag))]
        d.rounded_rectangle([48 * SS, y + 22 * SS, 108 * SS, y + 82 * SS], 12 * SS, fill=tint)
        d.text((78 * SS, y + 52 * SS), mono, font=F(B, 26 * SS), fill=BROWN, anchor="mm")
        d.text((128 * SS, y + 18 * SS), name, font=F(B, 21 * SS), fill=INK)
        d.text((128 * SS, y + 56 * SS), price, font=F(R, 18 * SS), fill=MUT)
        if flag:
            tw = 168 if "low" in stock else 150
            d.rounded_rectangle([(W - 52 - tw) * SS, y + 34 * SS, (W - 52) * SS, y + 70 * SS], 18 * SS, fill=AMBERT if "low" in stock else REDT)
            d.text(((W - 52 - tw // 2) * SS, y + 52 * SS), stock, font=F(B, 17 * SS), fill=scol, anchor="mm")
        else:
            d.text(((W - 52) * SS, y + 40 * SS), stock, font=F(B, 19 * SS), fill=scol, anchor="ra")
        y += 120 * SS
    nav(d, "Products")
    return im.resize((W, H), Image.LANCZOS)

khata().save(OUT / "khata_still.png")
products().save(OUT / "products_still.png")
print("khata + products done")
