#!/usr/bin/env python3
"""Screen 1 (Welcome) with ClipX set in — animated proof of the placement plan.
ClipX waves + blinks + bobs; the button breathes. 3s loop, 12fps, rendered at 2x."""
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
EM = (5, 150, 105); WHITE = (255, 255, 255)
SS = 2
W, H = 540 * SS, 1120 * SS

def frame(t, NF=36):
    im = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(im, "RGBA")
    ph = t / NF * 2 * math.pi
    d.ellipse([W - 190 * SS, -70 * SS, W + 40 * SS, 160 * SS], fill=(209, 250, 229))
    d.ellipse([-90 * SS, H - 260 * SS, 90 * SS, H - 80 * SS], fill=(254, 243, 199))
    bob = int(5 * SS * math.sin(ph))
    blink = t in (16, 17, 33, 34)
    wave = math.sin(ph * 3)
    clipx(d, W // 2, (118 * SS) + bob, 300 * SS,
          eyes="closed" if blink else "open", mouth="smile",
          armL=2.45 + 0.16 * wave, armR=0.25, wave=wave)
    cx = W // 2
    d.text((cx, 560 * SS), "Apni dukaan,", font=F(B, 44 * SS), fill=INK, anchor="ma")
    d.text((cx, 612 * SS), "apne phone mein.", font=F(B, 44 * SS), fill=EM, anchor="ma")
    d.text((cx, 686 * SS), "Billing, khata aur stock —", font=F(R, 23 * SS), fill=MUT, anchor="ma")
    d.text((cx, 718 * SS), "sab kuch, baghair internet ke.", font=F(R, 23 * SS), fill=MUT, anchor="ma")
    d.rounded_rectangle([118 * SS, 776 * SS, 268 * SS, 832 * SS], 28 * SS, outline=INK, width=2 * SS)
    d.text((193 * SS, 804 * SS), "English", font=F(B, 21 * SS), fill=INK, anchor="mm")
    d.rounded_rectangle([282 * SS, 776 * SS, 422 * SS, 832 * SS], 28 * SS, fill=INK)
    d.text((352 * SS, 804 * SS), "Roman Urdu", font=F(B, 21 * SS), fill=WHITE, anchor="mm")
    # breathing button: soft gold ring swells once per loop
    ring = (math.sin(ph - 0.6) + 1) / 2
    if ring > 0.55:
        grow = int((ring - 0.55) * 26 * SS)
        d.rounded_rectangle([28 * SS - grow, 884 * SS - grow, W - 28 * SS + grow, 958 * SS + grow],
                            20 * SS, outline=(245, 184, 61, int(140 * (ring - 0.55) / 0.45)))
    d.rounded_rectangle([28 * SS, 884 * SS, W - 28 * SS, 958 * SS], 18 * SS, fill=EM)
    d.text((cx - 14 * SS, 921 * SS), "Shuru Karein", font=F(B, 24 * SS), fill=WHITE, anchor="mm")
    d.text((392 * SS, 921 * SS), "→", font=F(DJB, 24 * SS), fill=WHITE, anchor="mm")
    d.text((cx, 990 * SS), "No sign-up. Pehle dukaan, account baad mein.", font=F(R, 19 * SS), fill=MUT, anchor="ma")
    return im.resize((540, 1120), Image.LANCZOS)

frames = [frame(t) for t in range(36)]
frames[0].save(OUT / "screen1_welcome_clipx.gif", save_all=True, append_images=frames[1:], duration=83, loop=0)
frames[6].save(OUT / "screen1_welcome_clipx_still.png")
print("welcome gif:", (OUT / "screen1_welcome_clipx.gif").stat().st_size // 1024, "KB")
