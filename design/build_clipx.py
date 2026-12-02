#!/usr/bin/env python3
"""ClipX — the user's CHOSEN design (2026-12-02): the original simple Keeper.
Soft white receipt body (no heavy outline), 5 awning tabs, plain dot eyes,
stick arms with circle hands, small zigzag teeth, plain green "Rs.".
No brows, no blush, no barcode. One parameterized character, 4x supersample."""
from PIL import Image, ImageDraw, ImageFont
import math, pathlib

OUT = pathlib.Path.home() / "workspace/shopkeeper-app/design/clipx"
OUT.mkdir(parents=True, exist_ok=True)
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
def F(p, s): return ImageFont.truetype(p, s)
EM = (4, 148, 100); GOLD = (245, 184, 61); GOLDD = (217, 119, 6)
WHITE = (255, 255, 255); INK = (23, 36, 30); EDGE = (206, 214, 208)

def clipx(d, cx, top, w, eyes="open", mouth="smile", armL=(1, 0.18), armR=(1, 0.18),
          pupil=(0, 0), prop=None, wave=0.0):
    """(cx, top): centre/top incl. awning. w: body width. armL/armR: (dir, droop) —
    dir is |x| direction sign applied per side; droop>0 = down, <0 = raised."""
    u = w / 300.0
    aw_h = int(34 * u)
    bx0, by0 = cx - w // 2, top + aw_h
    bx1, by1 = bx0 + w, by0 + int(330 * u)
    # arms (behind body): stick + circle hand
    def arm(side, spec):
        dirx, droop = spec
        sx = bx0 + int(4 * u) if side < 0 else bx1 - int(4 * u)
        sy = by0 + int(185 * u)
        L = 74 * u
        ex = sx + side * dirx * L * 0.82
        ey = sy + droop * L + (wave * 10 * u if side < 0 else 0)
        d.line([sx, sy, ex, ey], fill=INK, width=max(2, int(7 * u)))
        r = int(13 * u)
        d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=WHITE, outline=INK, width=max(1, int(3 * u)))
    arm(-1, armL); arm(1, armR)
    # body
    d.rounded_rectangle([bx0, by0, bx1, by1 - int(10 * u)], int(22 * u), fill=WHITE, outline=EDGE, width=max(1, int(2 * u)))
    teeth = 9; step = w / teeth
    for i in range(teeth):
        x = bx0 + i * step
        d.polygon([(x, by1 - int(12 * u)), (x + step, by1 - int(12 * u)), (x + step / 2, by1 + int(14 * u))], fill=WHITE)
    # awning tabs
    tw = w / 5
    for i in range(5):
        x = bx0 + i * tw
        col = EM if i % 2 == 0 else WHITE
        d.rounded_rectangle([x, top, x + tw, top + aw_h], int(7 * u), fill=col, outline=EDGE, width=max(1, int(1 * u)))
    d.rectangle([bx0, top + aw_h - int(8 * u), bx1, top + aw_h], fill=WHITE)
    # face
    ey_y = by0 + int(118 * u)
    for ex in (cx - int(52 * u), cx + int(52 * u)):
        if eyes in ("open", "concerned", "sorry", "thinking"):
            er = int(17 * u)
            px, py = int(pupil[0] * u), int(pupil[1] * u)
            d.ellipse([ex - er + px, ey_y - er + py, ex + er + px, ey_y + er + py], fill=INK)
            hr = int(5 * u)
            d.ellipse([ex - int(7 * u) + px, ey_y - int(9 * u) + py, ex - int(7 * u) + px + 2 * hr, ey_y - int(9 * u) + py + 2 * hr], fill=WHITE)
        elif eyes == "happy":
            d.arc([ex - int(19 * u), ey_y - int(15 * u), ex + int(19 * u), ey_y + int(13 * u)], 180, 360, fill=INK, width=max(2, int(6 * u)))
        elif eyes == "closed":
            d.arc([ex - int(19 * u), ey_y - int(13 * u), ex + int(19 * u), ey_y + int(15 * u)], 0, 180, fill=INK, width=max(2, int(6 * u)))
        elif eyes == "sleepy":
            d.line([ex - int(17 * u), ey_y, ex + int(17 * u), ey_y], fill=INK, width=max(2, int(6 * u)))
    my = ey_y + int(26 * u)
    if mouth == "smile":
        d.arc([cx - int(26 * u), my - int(16 * u), cx + int(26 * u), my + int(20 * u)], 15, 165, fill=INK, width=max(2, int(6 * u)))
    elif mouth == "open":
        d.pieslice([cx - int(22 * u), my - int(2 * u), cx + int(22 * u), my + int(34 * u)], 0, 180, fill=INK)
    elif mouth == "o":
        d.ellipse([cx - int(10 * u), my + int(4 * u), cx + int(10 * u), my + int(24 * u)], outline=INK, width=max(2, int(5 * u)))
    elif mouth == "flat":
        d.line([cx - int(17 * u), my + int(12 * u), cx + int(17 * u), my + int(12 * u)], fill=INK, width=max(2, int(6 * u)))
    elif mouth == "sad":
        d.arc([cx - int(22 * u), my + int(8 * u), cx + int(22 * u), my + int(44 * u)], 195, 345, fill=INK, width=max(2, int(6 * u)))
    # belly
    d.text((cx, by0 + int(238 * u)), "Rs.", font=F(B, int(44 * u)), fill=EM, anchor="ma")
    # props
    if prop == "coin":
        cy2 = top - int(30 * u)
        r = int(26 * u)
        d.ellipse([cx - r, cy2 - r, cx + r, cy2 + r], fill=GOLD, outline=GOLDD, width=max(2, int(3 * u)))
        d.text((cx, cy2), "Rs", font=F(B, int(24 * u)), fill=(58, 39, 3), anchor="mm")
    elif prop == "zzz":
        for dx, dy, sz in ((118, -6, 22), (140, -34, 30), (168, -70, 40)):
            d.text((cx + int(dx * u), top + int(dy * u)), "Z", font=F(B, int(sz * u)), fill=EM, anchor="mm")

MOODS = {
    "idle":      dict(eyes="open", mouth="smile", armL=(1, 0.18), armR=(1, 0.18)),
    "greeting":  dict(eyes="open", mouth="smile", armL=(0.72, -0.72), armR=(1, 0.18)),
    "happy":     dict(eyes="happy", mouth="smile", armL=(0.8, -0.35), armR=(0.8, -0.35)),
    "celebrate": dict(eyes="happy", mouth="open", armL=(0.62, -0.82), armR=(0.62, -0.82), prop="coin"),
    "nod":       dict(eyes="closed", mouth="smile", armL=(0.7, 0.5), armR=(0.7, 0.5)),
    "proud":     dict(eyes="happy", mouth="smile", armL=(0.5, -0.9), armR=(1, 0.18)),
    "concerned": dict(eyes="concerned", mouth="flat", armL=(1, 0.18), armR=(1, 0.02), pupil=(3, 2)),
    "sorry":     dict(eyes="sorry", mouth="sad", armL=(1, 0.6), armR=(1, 0.6), pupil=(0, 5)),
    "thinking":  dict(eyes="thinking", mouth="flat", armL=(1, 0.18), armR=(0.42, -0.85), pupil=(6, -4)),
    "sleepy":    dict(eyes="sleepy", mouth="o", armL=(0.72, -0.72), armR=(1, 0.3), prop="zzz"),
    "present":   dict(eyes="open", mouth="smile", armL=(1, 0.18), armR=(1, -0.05)),
    "thumbsup":  dict(eyes="happy", mouth="smile", armL=(1, 0.18), armR=(0.4, -0.95)),
}

if __name__ == "__main__":
    SS = 4
    for name, kw in MOODS.items():
        im = Image.new("RGBA", (500 * SS, 560 * SS), (0, 0, 0, 0))
        d = ImageDraw.Draw(im, "RGBA")
        clipx(d, 250 * SS, 96 * SS, 300 * SS, **kw)
        im.resize((500, 560), Image.LANCZOS).save(OUT / f"clipx_{name}.png")
    sheet = Image.new("RGB", (4 * 260 + 50, 3 * 300 + 40), (247, 244, 236))
    ds = ImageDraw.Draw(sheet)
    for i, name in enumerate(MOODS):
        p = Image.open(OUT / f"clipx_{name}.png").resize((234, 262))
        x, y = 10 + (i % 4) * 260, 10 + (i // 4) * 300
        sheet.paste(p, (x, y), p)
        ds.text((x + 117, y + 268), name.upper(), font=F(B, 17), fill=INK, anchor="ma")
    sheet.save(OUT / "clipx_contact_sheet.png")
    print("poses rebuilt in chosen style")
