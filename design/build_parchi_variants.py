#!/usr/bin/env python3
"""5 Parchi variants — the receipt character, five different executions.
V1 Classic Curl · V2 Awning Hat · V3 Tall & Slim · V4 The Roll · V5 Cap & Pencil.
Each in idle / celebrate / sleepy, same helper family as the 5-types sheet."""
from PIL import Image, ImageDraw, ImageFont
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_characters5 import face, arms, zzz, sparkle, SD, F, B, INK, EM, GOLD, GOLDD, WHITE, EDGE, PAPER

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/characters"
INK2 = INK

def zigzag(d, x0, y, w, teeth=8, depth=12):
    step = w / teeth
    for i in range(teeth):
        x = x0 + i * step
        d.polygon([(x, y), (x + step, y), (x + step / 2, y + depth)], fill=WHITE)

def body(d, x0, y0, w, h, rad=20):
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], rad, fill=WHITE, outline=EDGE, width=2)
    zigzag(d, x0, y0 + h - 2, w)

# ---------- V1 · Classic Curl (the original Parchi) ----------
def v1(d, cx, top, mood):
    from build_characters5 import parchi
    parchi(d, cx, top, mood)

# ---------- V2 · Awning Hat ----------
def v2(d, cx, top, mood):
    w, h = 252, 292
    x0, y0 = cx - w // 2, top + 52
    arms(d, ((x0, y0 + 160), (x0 + w, y0 + 160)), mood)
    body(d, x0, y0, w, h)
    seg = (w + 36) / 6
    for i in range(6):
        x = x0 - 18 + i * seg
        col = EM if i % 2 == 0 else WHITE
        d.rounded_rectangle([x, top + 14, x + seg, top + 58], 9, fill=col, outline=EDGE, width=1)
    d.rounded_rectangle([x0 - 24, top, x0 + w + 24, top + 20], 9, fill=INK)
    face(d, cx, y0 + 104, 46, mood)
    d.text((cx, y0 + 208), "Rs.", font=F(B, 40), fill=EM, anchor="ma")
    if mood == "celebrate": sparkle(d, cx, top - 22)
    if mood == "sleepy": zzz(d, x0 + w + 6, y0 - 6)

# ---------- V3 · Tall & Slim ----------
def v3(d, cx, top, mood):
    w, h = 178, 372
    x0, y0 = cx - w // 2, top + 30
    arms(d, ((x0, y0 + 190), (x0 + w, y0 + 190)), mood)
    body(d, x0, y0, w, h, rad=16)
    d.rounded_rectangle([x0, y0 - 20, x0 + w, y0 + 12], 10, fill=(240, 243, 240), outline=EDGE, width=2)
    face(d, cx, y0 + 92, 34, mood, scale=0.85)
    for i, wd in enumerate((96, 120, 84)):
        yy = y0 + 168 + i * 30
        d.rounded_rectangle([cx - wd // 2, yy, cx + wd // 2, yy + 9], 4, fill=(203, 213, 208))
    d.text((cx, y0 + 292), "Rs.", font=F(B, 36), fill=EM, anchor="ma")
    if mood == "celebrate": sparkle(d, cx, top - 12)
    if mood == "sleepy": zzz(d, x0 + w + 4, y0 - 4)

# ---------- V4 · The Roll ----------
def v4(d, cx, top, mood):
    w = 268
    x0, y0 = cx - w // 2, top + 44
    arms(d, ((x0, y0 + 150), (x0 + w, y0 + 150)), mood)
    d.rounded_rectangle([x0, y0, x0 + w, y0 + 238], 26, fill=WHITE, outline=EDGE, width=2)
    d.ellipse([x0, y0 - 24, x0 + w, y0 + 26], fill=(240, 243, 240), outline=EDGE, width=2)
    d.ellipse([cx - 44, y0 - 12, cx + 44, y0 + 14], outline=(190, 198, 192), width=3)
    d.ellipse([cx - 18, y0 - 5, cx + 18, y0 + 8], outline=(190, 198, 192), width=3)
    # unrolled flap hanging in front
    fx0, fy0, fw, fh = cx - 62, y0 + 196, 124, 96
    d.rounded_rectangle([fx0, fy0, fx0 + fw, fy0 + fh], 8, fill=WHITE, outline=EDGE, width=2)
    zigzag(d, fx0, fy0 + fh - 2, fw, teeth=5, depth=10)
    d.text((cx, fy0 + 22), "Rs.", font=F(B, 30), fill=EM, anchor="ma")
    face(d, cx, y0 + 104, 46, mood)
    if mood == "celebrate": sparkle(d, cx, top - 20)
    if mood == "sleepy": zzz(d, x0 + w + 6, y0 + 2)

# ---------- V5 · Cap & Pencil ----------
def v5(d, cx, top, mood):
    w, h = 250, 296
    x0, y0 = cx - w // 2, top + 40
    arms(d, ((x0, y0 + 164), (x0 + w, y0 + 164)), mood)
    body(d, x0, y0, w, h)
    # pencil in right hand (diagonal, tip down)
    px, py = x0 + w + 44, y0 + 108
    d.polygon([(px - 9, py - 58), (px + 9, py - 58), (px + 9, py + 34), (px, py + 58), (px - 9, py + 34)], fill=(245, 184, 61), outline=(180, 130, 20), width=2)
    d.rectangle([px - 9, py - 58, px + 9, py - 42], fill=(244, 164, 155))
    d.polygon([(px - 9, py + 34), (px + 9, py + 34), (px, py + 58)], fill=(60, 45, 30))
    # green flat cap, tilted on top-left
    d.pieslice([x0 - 6, y0 - 40, x0 + 150, y0 + 26], 180, 360, fill=EM)
    d.rounded_rectangle([x0 - 16, y0 - 14, x0 + 128, y0 + 2], 7, fill=(6, 95, 70))
    face(d, cx + 8, y0 + 106, 46, mood)
    d.text((cx + 8, y0 + 212), "Rs.", font=F(B, 40), fill=EM, anchor="ma")
    if mood == "celebrate": sparkle(d, cx + 60, top - 14)
    if mood == "sleepy": zzz(d, x0 + w + 26, y0 - 2)

VARIANTS = [("V1 · CLASSIC CURL", "the original parchi", v1),
            ("V2 · AWNING HAT", "scalloped canopy brim", v2),
            ("V3 · TALL & SLIM", "the long bill — elegant", v3),
            ("V4 · THE ROLL", "paper roll, flap in front", v4),
            ("V5 · CAP & PENCIL", "the working shopkeeper", v5)]
MOODS3 = ["idle", "celebrate", "sleepy"]

if __name__ == "__main__":
    SS = 3
    for vi, (label, sub, fn) in enumerate(VARIANTS):
        for mood in MOODS3:
            im = Image.new("RGBA", (500 * SS, 560 * SS), (0, 0, 0, 0))
            d = SD(ImageDraw.Draw(im, "RGBA"), SS)
            fn(d, 250, 78, mood)
            im.resize((500, 560), Image.LANCZOS).save(OUT / f"parchi_v{vi + 1}_{mood}.png")
    sheet = Image.new("RGB", (3 * 300 + 340, 5 * 300 + 30), PAPER)
    ds = ImageDraw.Draw(sheet)
    for vi, (label, sub, fn) in enumerate(VARIANTS):
        y = 15 + vi * 300
        ds.text((24, y + 128), label, font=F(B, 23), fill=INK)
        ds.text((24, y + 160), sub, font=F(B, 17), fill=(92, 114, 104))
        for mi, mood in enumerate(MOODS3):
            p = Image.open(OUT / f"parchi_v{vi + 1}_{mood}.png").resize((268, 300))
            sheet.paste(p, (330 + mi * 300, y), p)
    for mi, mood in enumerate(MOODS3):
        ds.text((330 + mi * 300 + 134, 5 * 300 + 2), mood.upper(), font=F(B, 16), fill=(92, 114, 104), anchor="ma")
    sheet.save(OUT / "parchi_variants_sheet.png")
    print("5 parchi variants done")
