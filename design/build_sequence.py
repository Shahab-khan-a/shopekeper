#!/usr/bin/env python3
"""UX sequence frames for the Emotional x Premium redesign — rendered with PIL
from the board's design tokens (real text, real data, no AI-garbled UI).
7 frames: onboarding x3 -> first bill (Pehli Bohani) -> morning -> soundbox -> day end."""
from PIL import Image, ImageDraw, ImageFont
import pathlib

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/sequence"
OUT.mkdir(parents=True, exist_ok=True)
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
def F(p, s): return ImageFont.truetype(p, s)
DJB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
W, H = 540, 1120
PAPER = (247, 244, 236); INK = (18, 33, 27); MUT = (92, 114, 104)
EM = (5, 150, 105); EMD = (4, 54, 42); EMM = (6, 95, 70)
GOLD = (245, 184, 61); GOLDD = (217, 119, 6); CARDL = (231, 226, 212)
CREAM = (254, 243, 199); BROWN = (146, 64, 14); WHITE = (255, 255, 255)
MINT = (110, 231, 183); PAPER_DIM = (233, 251, 243)

def rr(d, box, rad, **kw): d.rounded_rectangle(box, rad, **kw)
def txt(d, x, y, s, fnt, fill, anchor="la"):
    d.text((x, y), s, font=fnt, fill=fill, anchor=anchor)
def grad(w, h, top, bot):
    im = Image.new("RGB", (w, h)); dd = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1)
        dd.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    return im.convert("RGBA")

def keeper(d, cx, cy, s=1.0):
    """The Keeper: a friendly receipt character (geometric, Duolingo-style shape language).
    Lives ONLY in onboarding / empty / error states."""
    w, h = int(150 * s), int(185 * s)
    x0, y0 = cx - w // 2, cy - h // 2
    # awning (shop canopy)
    for i in range(5):
        col = EM if i % 2 == 0 else WHITE
        d.rounded_rectangle([x0 + i * w // 5, y0 - int(26 * s), x0 + (i + 1) * w // 5, y0 + int(8 * s)], int(8 * s), fill=col, outline=(200, 210, 200))
    # receipt body
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h - int(14 * s)], int(16 * s), fill=WHITE)
    # zigzag bottom
    step = w // 6
    for i in range(6):
        d.polygon([(x0 + i * step, y0 + h - int(14 * s)), (x0 + (i + 1) * step, y0 + h - int(14 * s)),
                   (x0 + i * step + step // 2, y0 + h)], fill=WHITE)
    # eyes + smile
    er = int(11 * s); ey = y0 + int(70 * s)
    for ex in (cx - int(32 * s), cx + int(32 * s)):
        d.ellipse([ex - er, ey - er, ex + er, ey + er], fill=INK)
        d.ellipse([ex - er + 3, ey - er + 2, ex - er + 9, ey - er + 8], fill=WHITE)
    d.arc([cx - int(26 * s), y0 + int(88 * s), cx + int(26 * s), y0 + int(128 * s)], 15, 165, fill=INK, width=max(2, int(5 * s)))
    # rupee line on receipt
    txt(d, cx, y0 + int(140 * s), "Rs.", F(B, int(24 * s)), EM, anchor="ma")

def header(d, step, title):
    txt(d, 28, 40, step, F(B, 21), EM)
    txt(d, 28, 70, title, F(B, 34), INK)
    for i in range(3):
        d.ellipse([28 + i * 30, 128, 44 + i * 30, 144], fill=EM if i <= int(step.split()[1]) - 1 else CARDL)

def big_button(d, y, label, fill=EM, color=WHITE):
    rr(d, [28, y, W - 28, y + 74], 18, fill=fill)
    txt(d, W // 2, y + 37, label, F(B, 24), color, anchor="mm")

# ---------- FRAME 1 · onboarding welcome ----------
im = Image.new("RGBA", (W, H), PAPER + (255,)); d = ImageDraw.Draw(im, "RGBA")
d.ellipse([W - 190, -70, W + 40, 160], fill=(209, 250, 229, 255))
d.ellipse([-90, H - 260, 90, H - 80], fill=(254, 243, 199, 255))
keeper(d, W // 2, 300, 1.15)
txt(d, W // 2, 480, "Apni dukaan,", F(B, 44), INK, anchor="ma")
txt(d, W // 2, 532, "apne phone mein.", F(B, 44), EM, anchor="ma")
txt(d, W // 2, 606, "Billing, khata aur stock —", F(R, 23), MUT, anchor="ma")
txt(d, W // 2, 638, "sab kuch, baghair internet ke.", F(R, 23), MUT, anchor="ma")
rr(d, [118, 716, 268, 772], 28, outline=INK, width=2)
txt(d, 193, 744, "English", F(B, 21), INK, anchor="mm")
rr(d, [282, 716, 422, 772], 28, fill=INK)
txt(d, 352, 744, "Roman Urdu", F(B, 21), WHITE, anchor="mm")
big_button(d, 830, "Shuru Karein")
txt(d, 386, 867, "\u2192", F(DJB, 24), WHITE, anchor="mm")
txt(d, W // 2, 936, "No sign-up. Pehle dukaan, account baad mein.", F(R, 19), MUT, anchor="ma")
im.convert("RGB").save(OUT / "frame1_onboard_welcome.png")

# ---------- FRAME 2 · onboarding: your shop ----------
im = Image.new("RGBA", (W, H), PAPER + (255,)); d = ImageDraw.Draw(im, "RGBA")
header(d, "STEP 1 OF 3", "Aap ki dukaan")
txt(d, 28, 190, "Shop ka naam", F(B, 20), MUT)
rr(d, [28, 224, W - 28, 292], 14, fill=WHITE, outline=EM, width=3)
txt(d, 48, 258, "Khan General Store", F(B, 25), INK, anchor="lm")
txt(d, 28, 322, "Aap ka naam", F(B, 20), MUT)
rr(d, [28, 356, W - 28, 424], 14, fill=WHITE, outline=CARDL, width=2)
txt(d, 48, 390, "Ahmed", F(B, 25), INK, anchor="lm")
txt(d, 28, 462, "Dukaan kis qisam ki hai?", F(B, 20), MUT)
chips = [("Kiryana", True), ("General Store", False), ("Pharmacy", False), ("Bakery", False), ("Mobile Shop", False), ("Doosri", False)]
cx, cy = 28, 500
for label, on in chips:
    wch = int(d.textlength(label, font=F(B, 21))) + 40
    if cx + wch > W - 28: cx, cy = 28, cy + 70
    rr(d, [cx, cy, cx + wch, cy + 56], 28, fill=EM if on else WHITE, outline=CARDL if not on else EM, width=2)
    txt(d, cx + wch // 2, cy + 28, label, F(B, 21), WHITE if on else INK, anchor="mm")
    cx += wch + 14
txt(d, 28, 680, "Ye naam har receipt par chhapega —", F(R, 20), MUT)
txt(d, 28, 710, "aur har subah app aap ko isi naam se bulayega.", F(R, 20), MUT)
big_button(d, 800, "Aage")
txt(d, 316, 837, "\u2192", F(DJB, 24), WHITE, anchor="mm")
txt(d, W // 2, 906, "Har cheez baad mein badal sakte hain.", F(R, 19), MUT, anchor="ma")
im.convert("RGB").save(OUT / "frame2_onboard_shop.png")

# ---------- FRAME 3 · onboarding: your way in (choice cards) ----------
im = Image.new("RGBA", (W, H), PAPER + (255,)); d = ImageDraw.Draw(im, "RGBA")
header(d, "STEP 2 OF 3", "Set up your stock, your way")
txt(d, 28, 190, "Choose how your shop starts. You can switch", F(R, 20), MUT)
txt(d, 28, 220, "or change everything later — nothing is locked.", F(R, 20), MUT)
cards = [
    ("layers", "Start with sample data", "120+ kiryana staples, ready with prices.",
     "Edit, add or remove anything — anytime.", True),
    ("plus", "Create your own", "Type it, scan a barcode, or snap a photo.",
     "Full control from the very first item.", False),
    ("play", "Explore the demo first", "A ready-made demo shop to learn in.",
     "Move to your real shop whenever ready.", False),
]
for i, (icon, title, l1, l2, rec) in enumerate(cards):
    y = 268 + i * 196
    rr(d, [28, y, W - 28, y + 172], 18, fill=WHITE, outline=EM if rec else CARDL, width=3 if rec else 2)
    if rec:
        rr(d, [W - 196, y - 17, W - 52, y + 17], 17, fill=GOLD)
        txt(d, W - 124, y, "RECOMMENDED", F(B, 16), (58, 39, 3), anchor="mm")
    d.ellipse([52, y + 30, 116, y + 94], fill=(209, 250, 229) if rec else (241, 245, 249))
    if icon == "layers":
        for k in range(3):
            rr(d, [66, y + 44 + k * 13, 102, y + 52 + k * 13], 3, fill=EM)
    elif icon == "plus":
        d.line([84, y + 46, 84, y + 78], fill=EM, width=7); d.line([68, y + 62, 100, y + 62], fill=EM, width=7)
    else:
        d.polygon([(74, y + 46), (74, y + 80), (102, y + 63)], fill=EM)
    txt(d, 136, y + 34, title, F(B, 24), INK)
    txt(d, 136, y + 76, l1, F(R, 19), MUT)
    txt(d, 136, y + 104, l2, F(R, 19), MUT)
    txt(d, W - 52, y + 132, "\u2192", F(DJB, 22), EM if rec else MUT, anchor="ra")
big_button(d, 880, "Continue")
txt(d, W // 2, 988, "Changeable anytime in Settings.", F(R, 19), MUT, anchor="ma")
im.convert("RGB").save(OUT / "frame3_onboard_choice.png")

# ---------- FRAME 4 · onboarding ends -> HOME (first landing) ----------
im = Image.new("RGBA", (W, H), PAPER + (255,)); d = ImageDraw.Draw(im, "RGBA")
rr(d, [78, 30, W - 78, 82], 26, fill=INK)
txt(d, W // 2 + 12, 56, "Setup complete — dukaan tayyar hai", F(B, 18), WHITE, anchor="mm")
txt(d, 108, 56, "\u2713", F(DJB, 17), GOLD, anchor="mm")
txt(d, 28, 116, "Welcome,", F(R, 22), MUT)
txt(d, 28, 146, "Ahmed Bhai", F(B, 32), INK)
txt(d, 28, 190, "Khan General Store", F(R, 21), MUT)
hero = grad(W - 56, 300, EMD, EMM)
mask = Image.new("L", hero.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, hero.size[0], hero.size[1]], 20, fill=255)
im.paste(hero, (28, 240), mask); d = ImageDraw.Draw(im, "RGBA")
txt(d, 52, 264, "TODAY'S SALES", F(B, 19), (167, 243, 208))
txt(d, 52, 294, "Rs. 0", F(B, 54), WHITE)
txt(d, 52, 372, "Your first bill is waiting —", F(R, 22), PAPER_DIM)
txt(d, 52, 404, "tap New Bill when the first customer comes.", F(R, 22), PAPER_DIM)
rr(d, [52, 452, W - 52, 500], 12, fill=(14, 116, 84))
txt(d, 70, 476, "Day goal: set yours in Settings", F(R, 19), (167, 243, 208), anchor="lm")
rr(d, [28, 568, 428, 624], 28, outline=GOLDD, width=2)
d.ellipse([50, 587, 64, 601], outline=GOLDD, width=2)
txt(d, 78, 596, "Pehli Bohani — first bill pending", F(B, 18), BROWN, anchor="lm")
qa = [("+", "New Bill"), ("=", "Khata"), ("#", "Stock")]
for i, (glyph, lab) in enumerate(qa):
    gx = 28 + i * 168
    rr(d, [gx, 652, gx + 152, 768], 16, fill=WHITE, outline=CARDL, width=2)
    txt(d, gx + 76, 690, glyph, F(DJB, 30), EM, anchor="mm")
    txt(d, gx + 76, 738, lab, F(B, 19), INK, anchor="ma")
rr(d, [28, 800, W - 28, 906], 16, fill=WHITE, outline=CARDL, width=2)
txt(d, 52, 824, "YOUR STOCK", F(B, 18), MUT)
txt(d, 52, 854, "124 items ready", F(B, 25), INK)
txt(d, W - 52, 862, "sample data", F(R, 19), MUT, anchor="ra")
rr(d, [28, 930, W - 28, 1036], 16, fill=WHITE, outline=CARDL, width=2)
txt(d, 52, 954, "KHATA", F(B, 18), MUT)
txt(d, 52, 984, "No udhaar yet — clean slate", F(B, 22), MUT)
im.convert("RGB").save(OUT / "frame4_home_first.png")

# ---------- FRAME 5 · morning dashboard ----------
im = Image.new("RGBA", (W, H), PAPER + (255,)); d = ImageDraw.Draw(im, "RGBA")
txt(d, 28, 44, "Assalam-o-Alaikum,", F(R, 22), MUT)
txt(d, 28, 74, "Ahmed Bhai", F(B, 32), INK)
txt(d, 28, 118, "Khan General Store", F(R, 21), MUT)
hero = grad(W - 56, 300, EMD, EMM)
mask = Image.new("L", hero.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, hero.size[0], hero.size[1]], 20, fill=255)
im.paste(hero, (28, 168), mask)
d = ImageDraw.Draw(im, "RGBA")
txt(d, 52, 192, "TODAY'S SALES", F(B, 19), (167, 243, 208))
txt(d, 52, 222, "Rs. 7,710", F(B, 54), WHITE)
txt(d, 52, 300, "Profit Rs. 800", F(R, 22), PAPER_DIM)
txt(d, W - 52, 300, "38 bills", F(R, 22), PAPER_DIM, anchor="ra")
rr(d, [52, 356, W - 52, 380], 12, fill=(14, 116, 84))
rr(d, [52, 356, 52 + int((W - 104) * 0.64), 380], 12, fill=GOLD)
txt(d, 52, 396, "64% of your Rs. 12,000 day goal — shabash!", F(R, 20), PAPER_DIM)
rr(d, [28, 492, 302, 548], 28, fill=CREAM)
d.ellipse([50, 511, 64, 525], fill=GOLDD)
txt(d, 176, 520, "Pehli Bohani done", F(B, 19), BROWN, anchor="mm")
qa = [("+", "New Bill"), ("=", "Khata"), ("#", "Stock")]
for i, (emo, lab) in enumerate(qa):
    gx = 28 + i * 168
    rr(d, [gx, 576, gx + 152, 692], 16, fill=WHITE, outline=CARDL, width=2)
    txt(d, gx + 76, 614, emo, F(DJB, 30), EM, anchor="mm")
    txt(d, gx + 76, 662, lab, F(B, 19), INK, anchor="ma")
rr(d, [28, 724, W - 28, 830], 16, fill=WHITE, outline=CARDL, width=2)
txt(d, 52, 748, "KHATA — TO COLLECT", F(B, 18), MUT)
txt(d, 52, 778, "Rs. 6,120", F(B, 30), GOLDD)
txt(d, W - 52, 790, "9 customers", F(R, 19), MUT, anchor="ra")
rr(d, [28, 854, W - 28, 960], 16, fill=WHITE, outline=CARDL, width=2)
txt(d, 52, 878, "LOW STOCK", F(B, 18), MUT)
txt(d, 52, 908, "Sugar 5kg", F(B, 25), INK)
txt(d, W - 52, 916, "2 left", F(B, 21), (185, 83, 9), anchor="ra")
im.convert("RGB").save(OUT / "frame5_morning.png")

# ---------- FRAME 6 · bill saved (soundbox) ----------
im = grad(W, H, EMD, EMM); d = ImageDraw.Draw(im, "RGBA")
d.ellipse([W // 2 - 84, 170, W // 2 + 84, 338], outline=MINT, width=5)
d.ellipse([W // 2 - 70, 184, W // 2 + 70, 324], fill=(255, 255, 255, 26))
txt(d, W // 2, 254, "\u2713", F(DJB, 70), MINT, anchor="mm")
txt(d, W // 2, 396, "Rs. 1,770", F(B, 58), WHITE, anchor="ma")
txt(d, W // 2, 478, "Bill saved · Cash received", F(R, 23), PAPER_DIM, anchor="ma")
for i, hh in enumerate([16, 30, 42, 24, 36, 18, 28]):
    x = W // 2 - 66 + i * 20
    rr(d, [x, 586 - hh // 2, x + 8, 586 + hh // 2], 4, fill=GOLD)
txt(d, W // 2, 630, "Spoken aloud in Urdu — customer hears it too", F(B, 19), GOLD, anchor="ma")
rr(d, [28, 716, W - 28, 790], 16, fill=(37, 211, 102))
txt(d, W // 2, 753, "Share Receipt on WhatsApp", F(B, 23), (6, 49, 15), anchor="mm")
rr(d, [28, 810, W - 28, 884], 16, outline=(255, 255, 255, 120), width=2)
txt(d, W // 2, 847, "Next Customer", F(B, 23), WHITE, anchor="mm")
txt(d, 396, 847, "\u2192", F(DJB, 23), WHITE, anchor="mm")
im.convert("RGB").save(OUT / "frame6_bill_saved.png")

# ---------- FRAME 7 · day-end closing ----------
im = Image.new("RGBA", (W, H), PAPER + (255,)); d = ImageDraw.Draw(im, "RGBA")
txt(d, 28, 44, "The day is done,", F(R, 22), MUT)
txt(d, 28, 74, "Khan General Store", F(B, 32), INK)
rr(d, [28, 150, W - 28, 640], 20, fill=INK)
txt(d, 52, 178, "TODAY · TUESDAY", F(B, 19), GOLD)
txt(d, 52, 208, "Rs. 7,710", F(B, 52), WHITE)
txt(d, 52, 282, "38 bills · best day this week", F(R, 21), (203, 213, 225))
rows = [("Profit", "Rs. 800"), ("Udhaar given", "Rs. 1,450"), ("Khata collected", "Rs. 2,300"), ("Top item", "Basmati Rice")]
for i, (k, v) in enumerate(rows):
    y = 348 + i * 66
    txt(d, 52, y, k, F(R, 22), (203, 213, 225))
    txt(d, W - 52, y, v, F(B, 22), MINT if k == "Khata collected" else WHITE, anchor="ra")
    if i < 3: d.line([52, y + 40, W - 52, y + 40], fill=(255, 255, 255, 40), width=1)
rr(d, [28, 680, W - 28, 754], 16, fill=EM)
txt(d, W // 2, 717, "Share Today's Card", F(B, 23), WHITE, anchor="mm")
txt(d, 96, 717, "\u2197", F(DJB, 22), WHITE, anchor="mm")
txt(d, W // 2, 800, "\"Kal phir milenge — see you tomorrow.\"", F(R, 21), MUT, anchor="ma")
keeper(d, W // 2, 950, 0.62)
im.convert("RGB").save(OUT / "frame7_day_end.png")
print("frames done")
