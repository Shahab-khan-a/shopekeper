#!/usr/bin/env python3
"""ClipX — the Shop Keeper character (user-named, our design, NOT AI).
One parameterized vector character, rendered crisp at 4x supersample.
Outputs: 12 mood poses as separate transparent PNGs (per-screen assets) + contact sheet."""
from PIL import Image, ImageDraw, ImageFont
import math, pathlib

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/clipx"
OUT.mkdir(parents=True, exist_ok=True)
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
def F(p, s): return ImageFont.truetype(p, s)
INK = (23, 36, 30); EM = (4, 148, 100); GOLD = (245, 184, 61); GOLDD = (217, 119, 6)
WHITE = (255, 255, 255); GREY = (203, 213, 208); BLUSH = (244, 164, 155)

def clipx(d, cx, top, w, eyes="open", mouth="smile", armL=0.25, armR=0.25,
          pupil=(0, 0), prop=None, wave=0.0):
    """Draw ClipX. (cx, top) = centre/top of the awning. w = body width (canvas px).
    armL/armR: radians from straight-down (positive = raised outward)."""
    u = w / 470.0                      # unit scale (master was 470 wide)
    bw, bh = w, int(520 * u)
    bx0, by0 = cx - bw // 2, top + int(88 * u)
    bx1, by1 = bx0 + bw, by0 + bh
    S = u
    def arm(side, ang):
        sx = bx0 + int(10 * S) if side < 0 else bx1 - int(10 * S)
        sy = by0 + int(185 * S)
        ex = sx + side * int(math.sin(ang) * 105 * S)
        ey = sy + int(math.cos(ang) * 105 * S)
        if side < 0 and wave:
            ex += int(wave * 14 * S); ey -= int(abs(wave) * 8 * S)
        d.line([sx, sy, ex, ey], fill=INK, width=int(30 * S))
        r = int(37 * S)
        d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=WHITE, outline=INK, width=int(6 * S))
        tr = int(15 * S); tx, ty = ex - side * int(24 * S), ey - int(28 * S)
        d.ellipse([tx - tr, ty - tr, tx + tr, ty + tr], fill=WHITE, outline=INK, width=int(5 * S))
        return ex, ey
    # body + zigzag
    step = bw // 7
    for i in range(7):
        x = bx0 + i * step
        tip = (x + step // 2, by1 + int(14 * S))
        d.polygon([(x, by1 - int(38 * S)), (x + step, by1 - int(38 * S)), tip], fill=WHITE)
        d.line([(x + int(2 * S), by1 - int(36 * S)), tip], fill=INK, width=int(5 * S))
        d.line([tip, (x + step - int(2 * S), by1 - int(36 * S))], fill=INK, width=int(5 * S))
    d.rounded_rectangle([bx0, by0, bx1, by1 - int(18 * S)], int(24 * S), fill=WHITE, outline=INK, width=int(6 * S))
    d.rectangle([bx0 + int(10 * S), by1 - int(25 * S), bx1 - int(10 * S), by1 - int(10 * S)], fill=WHITE)
    d.line([bx0 + int(3 * S), by1 - int(46 * S), bx0 + int(3 * S), by1 - int(12 * S)], fill=INK, width=int(5 * S))
    d.line([bx1 - int(3 * S), by1 - int(46 * S), bx1 - int(3 * S), by1 - int(12 * S)], fill=INK, width=int(5 * S))
    # awning
    aw_h = int(100 * S); aw_y0 = top
    seg = bw // 6
    for i in range(6):
        x = bx0 + i * seg
        col = EM if i % 2 == 0 else WHITE
        d.rectangle([x, aw_y0, x + seg, aw_y0 + aw_h - int(22 * S)], fill=col)
        d.ellipse([x, aw_y0 + aw_h - int(44 * S), x + seg, aw_y0 + aw_h], fill=col)
        d.arc([x, aw_y0 + aw_h - int(44 * S), x + seg, aw_y0 + aw_h], 0, 180, fill=INK, width=int(4 * S))
    d.rounded_rectangle([bx0 - int(9 * S), aw_y0 - int(11 * S), bx1 + int(9 * S), aw_y0 + int(14 * S)], int(11 * S), fill=INK)
    arm(-1, armL); arm(1, armR)
    # face
    ey_y = by0 + int(122 * S)
    brow_tilt = {"concerned": 1, "sorry": -1}.get(eyes, 0)
    for sgn, ex in ((-1, cx - int(84 * S)), (1, cx + int(84 * S))):
        by_ = ey_y - int(88 * S)
        d.arc([ex - int(30 * S), by_ - int(14 * S), ex + int(30 * S), by_ + int(16 * S)],
              200 + (sgn * brow_tilt * -18), 340 + (sgn * brow_tilt * -18), fill=INK, width=int(8 * S))
        if eyes in ("open", "concerned", "sorry", "thinking"):
            er = int(34 * S)
            d.ellipse([ex - er, ey_y - er, ex + er, ey_y + er], fill=INK)
            px, py = pupil
            hr = int(11 * S)
            d.ellipse([ex - int(14 * S) + int(px * S), ey_y - int(18 * S) + int(py * S),
                       ex - int(14 * S) + int(px * S) + 2 * hr, ey_y - int(18 * S) + int(py * S) + 2 * hr], fill=WHITE)
            d.ellipse([ex + int(8 * S) + int(px * S), ey_y + int(8 * S) + int(py * S),
                       ex + int(18 * S) + int(px * S), ey_y + int(18 * S) + int(py * S)], fill=WHITE)
        elif eyes == "happy":
            d.arc([ex - int(32 * S), ey_y - int(26 * S), ex + int(32 * S), ey_y + int(22 * S)], 180, 360, fill=INK, width=int(9 * S))
        elif eyes == "closed":
            d.arc([ex - int(32 * S), ey_y - int(22 * S), ex + int(32 * S), ey_y + int(26 * S)], 0, 180, fill=INK, width=int(9 * S))
        elif eyes == "sleepy":
            d.line([ex - int(30 * S), ey_y, ex + int(30 * S), ey_y], fill=INK, width=int(8 * S))
    for bx in (cx - int(150 * S), cx + int(150 * S)):
        d.ellipse([bx - int(28 * S), ey_y + int(48 * S), bx + int(28 * S), ey_y + int(70 * S)], fill=BLUSH + (150,))
    my = ey_y + int(30 * S)
    if mouth == "smile":
        d.arc([cx - int(38 * S), my - int(12 * S), cx + int(38 * S), my + int(52 * S)], 15, 165, fill=INK, width=int(9 * S))
    elif mouth == "open":
        d.pieslice([cx - int(34 * S), my - int(4 * S), cx + int(34 * S), my + int(56 * S)], 0, 180, fill=INK)
    elif mouth == "o":
        d.ellipse([cx - int(15 * S), my + int(8 * S), cx + int(15 * S), my + int(38 * S)], outline=INK, width=int(8 * S))
    elif mouth == "flat":
        d.line([cx - int(26 * S), my + int(24 * S), cx + int(26 * S), my + int(24 * S)], fill=INK, width=int(8 * S))
    elif mouth == "sad":
        d.arc([cx - int(34 * S), my + int(14 * S), cx + int(34 * S), my + int(66 * S)], 195, 345, fill=INK, width=int(9 * S))
    # belly: receipt lines + Rs.
    ly = by0 + int(258 * S)
    d.rounded_rectangle([bx0 + int(48 * S), ly, bx0 + int(250 * S), ly + int(12 * S)], int(6 * S), fill=GREY)
    d.rounded_rectangle([bx0 + int(282 * S), ly, bx1 - int(48 * S), ly + int(12 * S)], int(6 * S), fill=GREY)
    d.text((cx, by0 + int(288 * S)), "Rs.", font=F(B, int(108 * S)), fill=EM, anchor="ma")
    # props
    if prop == "coin":
        cy2 = top - int(72 * S)
        d.ellipse([cx - int(52 * S), cy2 - int(52 * S), cx + int(52 * S), cy2 + int(52 * S)], fill=GOLD, outline=GOLDD, width=int(6 * S))
        d.text((cx, cy2), "Rs", font=F(B, int(46 * S)), fill=(58, 39, 3), anchor="mm")
    elif prop == "zzz":
        for k, (dx, dy, sz) in enumerate(((150, -30, 30), (178, -66, 40), (214, -112, 52))):
            d.text((cx + int(dx * S), top + int(dy * S)), "Z", font=F(B, int(sz * S)), fill=EM, anchor="mm")
    elif prop == "thumb":
        pass  # thumbs-up is posed via arm angle + thumb bump already reads

MOODS = {
    "idle":      dict(eyes="open", mouth="smile", armL=0.25, armR=0.25),
    "greeting":  dict(eyes="open", mouth="smile", armL=2.45, armR=0.25),
    "happy":     dict(eyes="happy", mouth="smile", armL=0.85, armR=0.85),
    "celebrate": dict(eyes="happy", mouth="open", armL=2.7, armR=2.7, prop="coin"),
    "nod":       dict(eyes="closed", mouth="smile", armL=0.55, armR=0.55),
    "proud":     dict(eyes="happy", mouth="smile", armL=2.35, armR=0.5),
    "concerned": dict(eyes="concerned", mouth="flat", armL=0.7, armR=0.25, pupil=(0, 4)),
    "sorry":     dict(eyes="sorry", mouth="sad", armL=0.08, armR=0.08, pupil=(0, 10)),
    "thinking":  dict(eyes="thinking", mouth="flat", armL=0.25, armR=1.95, pupil=(10, -8)),
    "sleepy":    dict(eyes="sleepy", mouth="o", armL=2.3, armR=0.15, prop="zzz"),
    "present":   dict(eyes="open", mouth="smile", armL=0.25, armR=1.5),
    "thumbsup":  dict(eyes="happy", mouth="smile", armL=0.25, armR=2.5),
}

if __name__ == "__main__":
    SS = 4
    for name, kw in MOODS.items():
        im = Image.new("RGBA", (500 * SS, 560 * SS), (0, 0, 0, 0))
        d = ImageDraw.Draw(im, "RGBA")
        clipx(d, 250 * SS, 92 * SS, 300 * SS, **kw)
        im = im.resize((500, 560), Image.LANCZOS)
        im.save(OUT / f"clipx_{name}.png")
    # contact sheet on paper
    sheet = Image.new("RGB", (4 * 260 + 50, 3 * 300 + 40), (247, 244, 236))
    ds = ImageDraw.Draw(sheet)
    for i, name in enumerate(MOODS):
        p = Image.open(OUT / f"clipx_{name}.png").resize((234, 262))
        x, y = 10 + (i % 4) * 260, 10 + (i // 4) * 300
        sheet.paste(p, (x, y), p)
        ds.text((x + 117, y + 268), name.upper(), font=F(B, 17), fill=INK, anchor="ma")
    sheet.save(OUT / "clipx_contact_sheet.png")
    print("12 poses + sheet done")
