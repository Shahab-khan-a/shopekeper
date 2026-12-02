#!/usr/bin/env python3
"""5 NEW character concepts for Shop Keeper — user picks one.
Same clean vector family, five different bodies:
1 Parchi (receipt, curled top) · 2 Khata (ledger book) · 3 Sikka (coin)
4 Dukaan (little shop) · 5 Chai (kulhar cup). Each in idle / celebrate / sleepy."""
from PIL import Image, ImageDraw, ImageFont
import pathlib

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/characters"
OUT.mkdir(parents=True, exist_ok=True)
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
def F(p, s): return ImageFont.truetype(p, s)
INK = (23, 36, 30); EM = (4, 148, 100); EMD = (6, 95, 70)
GOLD = (245, 184, 61); GOLDD = (180, 110, 10); WHITE = (255, 255, 255)
EDGE = (206, 214, 208); CREAM = (255, 248, 230); TERRA = (196, 106, 54)
TERRAD = (158, 78, 36); PAPER = (247, 244, 236)

def face(d, cx, y, gap, mood, col=INK, scale=1.0):
    u = scale
    for ex in (cx - int(gap * u), cx + int(gap * u)):
        if mood == "idle":
            er = int(16 * u)
            d.ellipse([ex - er, y - er, ex + er, y + er], fill=col)
            hr = int(5 * u)
            d.ellipse([ex - int(6 * u), y - int(8 * u), ex - int(6 * u) + 2 * hr, y - int(8 * u) + 2 * hr], fill=WHITE)
        elif mood == "celebrate":
            d.arc([ex - int(17 * u), y - int(17 * u), ex + int(17 * u), y + int(9 * u)], 180, 360, fill=col, width=max(2, int(5 * u)))
        elif mood == "sleepy":
            d.line([ex - int(16 * u), y, ex + int(16 * u), y], fill=col, width=max(2, int(6 * u)))
    my = y + int(24 * u)
    if mood == "idle":
        d.arc([cx - int(26 * u), my - int(20 * u), cx + int(26 * u), my + int(14 * u)], 20, 160, fill=col, width=max(2, int(5 * u)))
    elif mood == "celebrate":
        d.pieslice([cx - int(21 * u), my - int(4 * u), cx + int(21 * u), my + int(32 * u)], 0, 180, fill=col)
    else:
        d.ellipse([cx - int(9 * u), my + int(2 * u), cx + int(9 * u), my + int(20 * u)], outline=col, width=max(2, int(5 * u)))

def arms(d, pts, mood, col=INK, hand=WHITE):
    """pts: ((lx,ly),(rx,ry)) shoulder anchors; celebrate raises hands."""
    (lx, ly), (rx, ry) = pts
    if mood == "celebrate":
        ends = [(lx - 52, ly - 62), (rx + 52, ry - 62)]
    elif mood == "sleepy":
        ends = [(lx - 46, ly + 30), (rx + 46, ry + 34)]
    else:
        ends = [(lx - 48, ly + 12), (rx + 48, ry + 12)]
    for (sx, sy), (ex, ey) in zip(pts, ends):
        d.line([sx, sy, ex, ey], fill=col, width=7)
        r = 12
        d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=hand, outline=col, width=3)

def zzz(d, x, y, col=EM):
    for dx, dy, sz in ((0, 0, 20), (20, -24, 27), (46, -54, 36)):
        d.text((x + dx, y + dy), "Z", font=F(B, sz), fill=col, anchor="mm")

def sparkle(d, cx, top):
    r = 24
    d.ellipse([cx - r, top - r, cx + r, top + r], fill=GOLD, outline=GOLDD, width=3)
    d.text((cx, top), "Rs", font=F(B, 21), fill=(58, 39, 3), anchor="mm")

# ---------- 1 · PARCHI — receipt with a curled top ----------
def parchi(d, cx, top, mood):
    w, h = 250, 300
    x0, y0 = cx - w // 2, top + 36
    arms(d, ((x0, y0 + 168), (x0 + w, y0 + 168)), mood)
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h - 10], 20, fill=WHITE, outline=EDGE, width=2)
    teeth = 8; step = w / teeth
    for i in range(teeth):
        x = x0 + i * step
        d.polygon([(x, y0 + h - 12), (x + step, y0 + h - 12), (x + step / 2, y0 + h + 12)], fill=WHITE)
    # paper curl at top
    d.rounded_rectangle([x0, y0 - 26, x0 + w, y0 + 16], 14, fill=(240, 243, 240), outline=EDGE, width=2)
    d.arc([x0 + w - 64, y0 - 44, x0 + w - 6, y0 + 2], 300, 130, fill=EDGE, width=4)
    face(d, cx, y0 + 108, 46, mood)
    d.text((cx, y0 + 218), "Rs.", font=F(B, 40), fill=EM, anchor="ma")
    if mood == "celebrate": sparkle(d, cx, top - 6)
    if mood == "sleepy": zzz(d, x0 + w + 8, y0 + 6)

# ---------- 2 · KHATA — the ledger book ----------
def khata(d, cx, top, mood):
    w, h = 240, 310
    x0, y0 = cx - w // 2, top + 20
    arms(d, ((x0, y0 + 176), (x0 + w, y0 + 176)), mood, col=INK)
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], 18, fill=EMD, outline=(4, 60, 42), width=2)
    d.rounded_rectangle([x0 + 16, y0 + 12, x0 + w - 8, y0 + h - 12], 12, fill=EM)
    d.rectangle([x0 + w - 26, y0 + 12, x0 + w - 8, y0 + h - 12], fill=(240, 243, 240))  # page edges
    for i in range(5):
        yy = y0 + 34 + i * 52
        d.line([x0 + w - 22, yy, x0 + w - 12, yy], fill=(190, 198, 192), width=3)
    # gold ribbon bookmark
    d.polygon([(cx + 52, y0 + h - 4), (cx + 78, y0 + h - 4), (cx + 78, y0 + h + 34), (cx + 65, y0 + h + 20), (cx + 52, y0 + h + 34)], fill=GOLD)
    face(d, cx - 8, y0 + 116, 44, mood, col=WHITE)
    d.text((cx - 8, y0 + 226), "Rs.", font=F(B, 38), fill=(255, 230, 150), anchor="ma")
    if mood == "celebrate": sparkle(d, cx, top - 14)
    if mood == "sleepy": zzz(d, x0 + w + 6, y0 + 8)

# ---------- 3 · SIKKA — the golden coin ----------
def sikka(d, cx, top, mood):
    r = 138
    cy = top + 168
    arms(d, ((cx - r, cy + 16), (cx + r, cy + 16)), mood, col=GOLDD, hand=GOLD)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOLD, outline=GOLDD, width=4)
    d.ellipse([cx - r + 16, cy - r + 16, cx + r - 16, cy + r - 16], outline=(255, 214, 110), width=5)
    face(d, cx, cy - 26, 48, mood, col=(120, 72, 4))
    d.text((cx, cy + 52), "Rs.", font=F(B, 44), fill=(120, 72, 4), anchor="ma")
    if mood == "celebrate":
        for dx, dy in ((-120, -70), (124, -52), (96, -118)):
            d.text((cx + dx, cy + dy), "+", font=F(B, 30), fill=GOLDD, anchor="mm")
    if mood == "sleepy": zzz(d, cx + r - 8, cy - r + 16, col=GOLDD)

# ---------- 4 · DUKAAN — the little shop ----------
def dukaan(d, cx, top, mood):
    w, h = 272, 262
    x0, y0 = cx - w // 2, top + 84
    arms(d, ((x0, y0 + 140), (x0 + w, y0 + 140)), mood)
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], 14, fill=CREAM, outline=EDGE, width=2)
    # awning roof
    seg = w / 6
    for i in range(6):
        x = x0 - 8 + i * (seg + 2.6)
        col = EM if i % 2 == 0 else WHITE
        d.rounded_rectangle([x, top + 26, x + seg + 2, top + 84], 10, fill=col, outline=EDGE, width=1)
    d.rounded_rectangle([x0 - 14, top + 8, x0 + w + 14, top + 34], 10, fill=INK)
    face(d, cx, y0 + 66, 46, mood)
    # door (his little doorway belly)
    d.rounded_rectangle([cx - 34, y0 + 158, cx + 34, y0 + h], 10, fill=EMD)
    d.ellipse([cx + 14, y0 + 204, cx + 24, y0 + 214], fill=GOLD)
    if mood == "celebrate": sparkle(d, cx, top - 16)
    if mood == "sleepy": zzz(d, x0 + w + 6, y0 - 30)

# ---------- 5 · CHAI — the kulhar cup ----------
def chai(d, cx, top, mood):
    w_top, w_bot, h = 252, 176, 268
    y0 = top + 62
    x0 = cx - w_top // 2
    arms(d, ((x0 + 16, y0 + 130), (x0 + w_top - 16, y0 + 130)), mood, col=TERRAD, hand=CREAM)
    # steam
    for dx in (-44, 16):
        d.arc([cx + dx - 16, top - 6, cx + dx + 16, top + 44], 270, 90, fill=(178, 190, 182), width=5)
        d.arc([cx + dx - 16, top + 18, cx + dx + 16, top + 62], 90, 270, fill=(178, 190, 182), width=5)
    # cup (trapezoid)
    d.polygon([(x0, y0), (x0 + w_top, y0), (cx + w_bot // 2, y0 + h), (cx - w_bot // 2, y0 + h)], fill=TERRA)
    d.polygon([(x0, y0), (x0 + w_top, y0), (x0 + w_top - 10, y0 + 20), (x0 + 10, y0 + 20)], fill=TERRAD)
    d.ellipse([x0, y0 - 12, x0 + w_top, y0 + 14], fill=(222, 158, 92), outline=TERRAD, width=3)  # chai surface
    # saucer
    d.ellipse([cx - 108, y0 + h - 4, cx + 108, y0 + h + 22], fill=TERRAD)
    face(d, cx, y0 + 108, 44, mood, col=(255, 240, 220))
    d.text((cx, y0 + 190), "Rs.", font=F(B, 34), fill=(255, 240, 220), anchor="ma")
    if mood == "celebrate": sparkle(d, cx - 120, top + 66)
    if mood == "sleepy": zzz(d, x0 + w_top + 2, y0 - 8, col=TERRAD)

CHARS = [("1 · PARCHI — the receipt", parchi), ("2 · KHATA — the ledger book", khata),
         ("3 · SIKKA — the coin", sikka), ("4 · DUKAAN — the little shop", dukaan),
         ("5 · CHAI — the chai cup", chai)]
MOODS3 = ["idle", "celebrate", "sleepy"]

class SD:
    """Scaling draw proxy: draws everything at SSx for crisp supersampled edges."""
    def __init__(self, d, s): self._d, self._s = d, s
    def _deep(self, a):
        if isinstance(a, tuple): return tuple(self._deep(x) for x in a)
        if isinstance(a, list): return [self._deep(x) for x in a]
        if isinstance(a, (int, float)): return a * self._s
        return a
    def __getattr__(self, name):
        fn = getattr(self._d, name)
        def wrap(*args, **kw):
            if name in ("arc", "pieslice") and len(args) >= 3:
                args = (self._deep(args[0]),) + tuple(args[1:])  # never scale angles
            else:
                args = tuple(self._deep(a) for a in args)
            if "width" in kw: kw["width"] = max(1, int(kw["width"] * self._s))
            if kw.get("font") is not None: kw["font"] = F(B, int(kw["font"].size * self._s))
            return fn(*args, **kw)
        return wrap

if __name__ == "__main__":
    SS = 3
    for ci, (label, fn) in enumerate(CHARS):
        for mood in MOODS3:
            im = Image.new("RGBA", (500 * SS, 560 * SS), (0, 0, 0, 0))
            d = SD(ImageDraw.Draw(im, "RGBA"), SS)
            fn(d, 250, 78, mood)
            im.resize((500, 560), Image.LANCZOS).save(OUT / f"type{ci + 1}_{mood}.png")
    sheet = Image.new("RGB", (3 * 300 + 340, 5 * 300 + 30), PAPER)
    ds = ImageDraw.Draw(sheet)
    for ci, (label, fn) in enumerate(CHARS):
        y = 15 + ci * 300
        ds.text((24, y + 128), label.split(" \u2014 ")[0], font=F(B, 25), fill=INK)
        ds.text((24, y + 162), label.split(" \u2014 ")[1], font=F(B, 18), fill=(92, 114, 104))
        for mi, mood in enumerate(MOODS3):
            p = Image.open(OUT / f"type{ci + 1}_{mood}.png").resize((268, 300))
            sheet.paste(p, (330 + mi * 300, y), p)
    for mi, mood in enumerate(MOODS3):
        ds.text((330 + mi * 300 + 134, 5 * 300 + 2), mood.upper(), font=F(B, 16), fill=(92, 114, 104), anchor="ma")
    sheet.save(OUT / "characters5_sheet.png")
    print("5 types x 3 moods done")
