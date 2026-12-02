#!/usr/bin/env python3
"""COUNTER screen (still) + BILL SAVED soundbox moment (animated) with Parchi V2.
Counter follows the rush-hour rule: no character while billing — speed first.
Bill Saved is THE moment: Parchi celebrate-hop, gold coin, sound waves, spoken amount."""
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
SS = 2
W, H = 540, 1120
ITEMS = [("A", "Aata 10kg", "1 × Rs. 850", "Rs. 850", (254, 243, 199), BROWN),
         ("S", "Sugar 5kg", "1 × Rs. 475", "Rs. 475", (219, 234, 254), (30, 64, 175)),
         ("C", "Chai Patti 250g", "1 × Rs. 240", "Rs. 240", (254, 226, 226), (153, 27, 27)),
         ("S", "Sabun (3 pack)", "1 × Rs. 125", "Rs. 125", (220, 252, 231), (22, 101, 52)),
         ("B", "Biscuit Family Pack", "1 × Rs. 80", "Rs. 80", (237, 233, 254), (91, 33, 182))]

def counter_base(with_overlay_dim=False):
    im = Image.new("RGB", (W * SS, H * SS), PAPER)
    d = ImageDraw.Draw(im, "RGBA")
    d.text((28 * SS, 40 * SS), "New Bill", font=F(B, 30 * SS), fill=INK)
    d.text(((W - 28) * SS, 52 * SS), "Bill #128", font=F(R, 19 * SS), fill=MUT, anchor="ra")
    d.rounded_rectangle([28 * SS, 96 * SS, (W - 28) * SS, 156 * SS], 14 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
    d.text((52 * SS, 126 * SS), "⌕", font=F(DJB, 24 * SS), fill=MUT, anchor="mm")
    d.text((84 * SS, 126 * SS), "Search item or scan barcode…", font=F(R, 20 * SS), fill=MUT, anchor="lm")
    y = 180 * SS
    for mono, name, sub, tot, tint, tcol in ITEMS:
        d.rounded_rectangle([28 * SS, y, (W - 28) * SS, y + 104 * SS], 14 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
        d.rounded_rectangle([48 * SS, y + 22 * SS, 108 * SS, y + 82 * SS], 12 * SS, fill=tint)
        d.text((78 * SS, y + 52 * SS), mono, font=F(B, 26 * SS), fill=tcol, anchor="mm")
        d.text((128 * SS, y + 20 * SS), name, font=F(B, 21 * SS), fill=INK)
        d.text((128 * SS, y + 56 * SS), sub, font=F(R, 18 * SS), fill=MUT)
        d.text(((W - 52) * SS, y + 38 * SS), tot, font=F(B, 22 * SS), fill=INK, anchor="ra")
        y += 120 * SS
    d.rounded_rectangle([28 * SS, 792 * SS, (W - 28) * SS, 896 * SS], 16 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
    d.text((52 * SS, 818 * SS), "Subtotal", font=F(R, 20 * SS), fill=MUT)
    d.text(((W - 52) * SS, 818 * SS), "Rs. 1,770", font=F(R, 20 * SS), fill=INK, anchor="ra")
    d.text((52 * SS, 852 * SS), "Discount", font=F(R, 20 * SS), fill=MUT)
    d.text(((W - 52) * SS, 852 * SS), "Rs. 0", font=F(R, 20 * SS), fill=INK, anchor="ra")
    for i, (lab, sel) in enumerate([("Cash", True), ("Khata", False), ("Split", False)]):
        x = (28 + i * 168) * SS
        d.rounded_rectangle([x, 920 * SS, x + 152 * SS, 976 * SS], 28 * SS,
                            fill=EM if sel else WHITE, outline=EM if sel else CARDL, width=2 * SS)
        d.text((x + 76 * SS, 948 * SS), lab, font=F(B, 20 * SS), fill=WHITE if sel else INK, anchor="mm")
    d.rounded_rectangle([28 * SS, 1000 * SS, (W - 28) * SS, 1084 * SS], 16 * SS, fill=EM)
    d.text((W * SS // 2, 1042 * SS), "Charge  ·  Rs. 1,770", font=F(B, 25 * SS), fill=WHITE, anchor="mm")
    if with_overlay_dim:
        ov = Image.new("RGBA", im.size, (10, 30, 22, 150))
        im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")
    return im

def billsaved_frame(t, NF=36):
    im = counter_base(with_overlay_dim=True)
    d = ImageDraw.Draw(im, "RGBA")
    pop = min(1.0, t / 5.0); pop = 1 - (1 - pop) ** 3
    # success sheet: x 28..W-28, y 120..940 (1x), pops in around its centre
    ccx, ccy = 270, 530
    cw, ch = int(484 * pop) * SS, int(820 * pop) * SS
    if cw > 40:
        card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        cd = ImageDraw.Draw(card)
        cd.rounded_rectangle([0, 0, cw, ch], int(24 * SS * max(pop, 0.2)), fill=(255, 251, 244, 255))
        im.paste(card, (int((ccx - 242 * pop) * SS), int((ccy - 410 * pop) * SS)), card)
    d = ImageDraw.Draw(im, "RGBA"); sd = SD(d, SS)
    if pop < 0.85:
        return im.resize((W, H), Image.LANCZOS)
    hop = abs(math.sin(t / 3.4)) * 12 if 3 <= t <= 22 else 0
    parchi_v2(sd, 270, int(150 - hop), 168, eyes="happy", mouth="open",
              armL=(52, -62), armR=(52, -62), prop="coin")
    if 5 <= t <= 26:
        for k in range(3):
            ph = ((t - 5) / 7.0 + k / 3.0) % 1.0
            r = int((30 + ph * 84) * SS)
            a = int(190 * (1 - ph))
            d.ellipse([270 * SS - r, 300 * SS - r, 270 * SS + r, 300 * SS + r],
                      outline=(245, 184, 61, a), width=int(4 * SS))
    d.ellipse([236 * SS, 452 * SS, 304 * SS, 520 * SS], fill=EM)
    d.line([252 * SS, 486 * SS, 266 * SS, 500 * SS], fill=WHITE, width=7 * SS)
    d.line([266 * SS, 500 * SS, 292 * SS, 468 * SS], fill=WHITE, width=7 * SS)
    d.text((270 * SS, 544 * SS), "Bill Saved!", font=F(B, 38 * SS), fill=INK, anchor="ma")
    d.text((270 * SS, 604 * SS), "Rs. 1,770 · Cash", font=F(B, 27 * SS), fill=EMM, anchor="ma")
    d.text((270 * SS, 646 * SS), "\u201cEk hazaar saat sau sattar rupay\u201d", font=F(R, 20 * SS), fill=MUT, anchor="ma")
    d.text((270 * SS, 678 * SS), "bol kar suna diya gaya", font=F(R, 18 * SS), fill=MUT, anchor="ma")
    if t >= 8:
        d.rounded_rectangle([52 * SS, 730 * SS, 262 * SS, 798 * SS], 14 * SS, fill=(37, 211, 102))
        d.text((157 * SS, 764 * SS), "WhatsApp", font=F(B, 21 * SS), fill=WHITE, anchor="mm")
        d.rounded_rectangle([278 * SS, 730 * SS, 488 * SS, 798 * SS], 14 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
        d.text((383 * SS, 764 * SS), "Print", font=F(B, 21 * SS), fill=INK, anchor="mm")
        d.rounded_rectangle([52 * SS, 818 * SS, 488 * SS, 886 * SS], 14 * SS, fill=EM)
        d.text((270 * SS, 852 * SS), "New Bill  +", font=F(B, 22 * SS), fill=WHITE, anchor="mm")
    if 3 <= t <= 15:
        for i in range(14):
            sx = (60 + (i * 67) % 420) * SS
            sy = int((150 + (t - 3) * 24 + (i * 41) % 60)) * SS
            if sy < 430 * SS:
                d.ellipse([sx, sy, sx + 7 * SS, sy + 7 * SS], fill=GOLD + (220,))
    return im.resize((W, H), Image.LANCZOS)

counter_base().resize((W, H), Image.LANCZOS).save(OUT / "counter_still.png")
frames = [billsaved_frame(t) for t in range(36)]
frames[0].save(OUT / "billsaved.gif", save_all=True, append_images=frames[1:], duration=83, loop=0)
frames[14].save(OUT / "billsaved_still.png")
print("counter + billsaved done:", (OUT / "billsaved.gif").stat().st_size // 1024, "KB gif")
