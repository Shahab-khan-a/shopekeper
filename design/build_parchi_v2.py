#!/usr/bin/env python3
"""PARCHI V2 · Awning Hat — the chosen character (user, 2026-12-02; black top bar removed).
Full 12-mood set as separate transparent PNGs + contact sheet.
Soft style: white receipt body, scalloped awning brim (no cap bar), dot eyes, stick arms."""
from PIL import Image, ImageDraw, ImageFont
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_characters5 import SD, F, B, INK, EM, GOLD, GOLDD, WHITE, EDGE

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/parchi"
OUT.mkdir(parents=True, exist_ok=True)

def parchi_v2(d, cx, top, w=252, eyes="open", mouth="smile", armL=(48, 12), armR=(48, 12),
              pupil=(0, 0), prop=None, wave=0.0):
    """(cx, top): centre/top of the awning. armL/armR: hand offset from shoulder (x out, y)."""
    u = w / 252.0
    h = int(292 * u)
    x0, y0 = cx - w // 2, top + int(52 * u)
    # arms
    for side, (ox, oy) in ((-1, armL), (1, armR)):
        sx = x0 + int(4 * u) if side < 0 else x0 + w - int(4 * u)
        sy = y0 + int(160 * u)
        ex, ey = sx + side * int(ox * u), sy + int(oy * u)
        if side < 0: ey += int(wave * 8 * u)
        d.line([sx, sy, ex, ey], fill=INK, width=max(2, int(7 * u)))
        r = int(12 * u)
        d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=WHITE, outline=INK, width=max(1, int(3 * u)))
    # body + zigzag
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h - int(2 * u)], int(20 * u), fill=WHITE, outline=EDGE, width=max(1, int(2 * u)))
    teeth = 8; step = w / teeth
    for i in range(teeth):
        x = x0 + i * step
        d.polygon([(x, y0 + h - int(4 * u)), (x + step, y0 + h - int(4 * u)), (x + step / 2, y0 + h + int(10 * u))], fill=WHITE)
    # awning brim — scalloped tabs, NO black bar (user instruction)
    seg = (w + int(36 * u)) / 6
    for i in range(6):
        x = x0 - int(18 * u) + i * seg
        col = EM if i % 2 == 0 else WHITE
        d.rounded_rectangle([x, top + int(14 * u), x + seg, top + int(58 * u)], int(9 * u), fill=col, outline=EDGE, width=max(1, int(1 * u)))
    # face
    ey_y = y0 + int(104 * u)
    for ex in (cx - int(46 * u), cx + int(46 * u)):
        if eyes in ("open", "concerned", "sorry", "thinking"):
            er = int(16 * u)
            px, py = int(pupil[0] * u), int(pupil[1] * u)
            d.ellipse([ex - er + px, ey_y - er + py, ex + er + px, ey_y + er + py], fill=INK)
            hr = int(5 * u)
            d.ellipse([ex - int(6 * u) + px, ey_y - int(8 * u) + py, ex - int(6 * u) + px + 2 * hr, ey_y - int(8 * u) + py + 2 * hr], fill=WHITE)
        elif eyes == "happy":
            d.arc([ex - int(17 * u), ey_y - int(17 * u), ex + int(17 * u), ey_y + int(9 * u)], 180, 360, fill=INK, width=max(2, int(5 * u)))
        elif eyes == "closed":
            d.arc([ex - int(17 * u), ey_y - int(9 * u), ex + int(17 * u), ey_y + int(17 * u)], 0, 180, fill=INK, width=max(2, int(5 * u)))
        elif eyes == "sleepy":
            d.line([ex - int(16 * u), ey_y, ex + int(16 * u), ey_y], fill=INK, width=max(2, int(5 * u)))
    my = ey_y + int(24 * u)
    if mouth == "smile":
        d.arc([cx - int(26 * u), my - int(20 * u), cx + int(26 * u), my + int(14 * u)], 20, 160, fill=INK, width=max(2, int(5 * u)))
    elif mouth == "open":
        d.pieslice([cx - int(21 * u), my - int(4 * u), cx + int(21 * u), my + int(32 * u)], 0, 180, fill=INK)
    elif mouth == "o":
        d.ellipse([cx - int(9 * u), my + int(2 * u), cx + int(9 * u), my + int(20 * u)], outline=INK, width=max(2, int(4 * u)))
    elif mouth == "flat":
        d.line([cx - int(16 * u), my + int(10 * u), cx + int(16 * u), my + int(10 * u)], fill=INK, width=max(2, int(5 * u)))
    elif mouth == "sad":
        d.arc([cx - int(22 * u), my + int(6 * u), cx + int(22 * u), my + int(40 * u)], 195, 345, fill=INK, width=max(2, int(5 * u)))
    d.text((cx, y0 + int(208 * u)), "Rs.", font=F(B, int(40 * u)), fill=EM, anchor="ma")
    if prop == "coin":
        cy2 = top - int(16 * u); r = int(24 * u)
        d.ellipse([cx - r, cy2 - r, cx + r, cy2 + r], fill=GOLD, outline=GOLDD, width=max(2, int(3 * u)))
        d.text((cx, cy2), "Rs", font=F(B, int(20 * u)), fill=(58, 39, 3), anchor="mm")
    elif prop == "zzz":
        for dx, dy, sz in ((118, -4, 20), (138, -30, 26), (164, -62, 34)):
            d.text((cx + int(dx * u), top + int(dy * u)), "Z", font=F(B, int(sz * u)), fill=EM, anchor="mm")

MOODS = {
    "idle":      dict(eyes="open", mouth="smile"),
    "greeting":  dict(eyes="open", mouth="smile", armL=(40, -58)),
    "happy":     dict(eyes="happy", mouth="smile", armL=(44, -26), armR=(44, -26)),
    "celebrate": dict(eyes="happy", mouth="open", armL=(52, -62), armR=(52, -62), prop="coin"),
    "nod":       dict(eyes="closed", mouth="smile", armL=(34, 34), armR=(34, 34)),
    "proud":     dict(eyes="happy", mouth="smile", armL=(40, -64)),
    "concerned": dict(eyes="concerned", mouth="flat", armR=(52, 2), pupil=(3, 2)),
    "sorry":     dict(eyes="sorry", mouth="sad", armL=(40, 40), armR=(40, 40), pupil=(0, 5)),
    "thinking":  dict(eyes="thinking", mouth="flat", armR=(30, -52), pupil=(6, -4)),
    "sleepy":    dict(eyes="sleepy", mouth="o", armL=(40, -58), armR=(44, 30), prop="zzz"),
    "present":   dict(eyes="open", mouth="smile", armR=(56, 0)),
    "thumbsup":  dict(eyes="happy", mouth="smile", armR=(26, -66)),
}

if __name__ == "__main__":
    SS = 3
    for name, kw in MOODS.items():
        im = Image.new("RGBA", (500 * SS, 560 * SS), (0, 0, 0, 0))
        d = SD(ImageDraw.Draw(im, "RGBA"), SS)
        parchi_v2(d, 250, 92, 252, **kw)
        im.resize((500, 560), Image.LANCZOS).save(OUT / f"parchi_{name}.png")
    sheet = Image.new("RGB", (4 * 260 + 50, 3 * 300 + 40), (247, 244, 236))
    ds = ImageDraw.Draw(sheet)
    for i, name in enumerate(MOODS):
        p = Image.open(OUT / f"parchi_{name}.png").resize((234, 262))
        x, y = 10 + (i % 4) * 260, 10 + (i // 4) * 300
        sheet.paste(p, (x, y), p)
        ds.text((x + 117, y + 268), name.upper(), font=F(B, 17), fill=INK, anchor="ma")
    sheet.save(OUT / "parchi_contact_sheet.png")
    print("V2 full mood set done")
