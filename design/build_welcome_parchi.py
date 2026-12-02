#!/usr/bin/env python3
"""ONBOARDING WELCOME redone with Parchi V2 (the old frame was deleted with the
discarded characters). Animated: Parchi waves hello, then settles to idle + blinks.
Also rebuilds the 4-frame onboarding strip: Welcome / Your Shop / Your Way In / Home."""
from PIL import Image, ImageDraw, ImageFont
import math, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_parchi_v2 import parchi_v2
from build_characters5 import SD

SEQ = pathlib.Path.home() / "workspace/shopkeeper-app/design/sequence"
B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
def F(p, s): return ImageFont.truetype(p, s)
PAPER = (247, 244, 236); INK = (18, 33, 27); MUT = (92, 114, 104)
EM = (5, 150, 105); EMM = (6, 95, 70); GOLD = (245, 184, 61)
CARDL = (231, 226, 212); WHITE = (255, 255, 255)
SS = 2
W, H = 540, 1120

def frame(t, NF=36):
    im = Image.new("RGB", (W * SS, H * SS), PAPER)
    d = ImageDraw.Draw(im, "RGBA"); sd = SD(d, SS)
    ph = t / NF * 2 * math.pi
    bob = int(4 * math.sin(ph))
    waving = t < 19
    blink = t in (24, 25, 33, 34)
    if waving:
        osc = 0.22 * math.sin(ph * 6)
        parchi_v2(sd, 270, 120 + bob, 216, eyes="open", mouth="smile",
                  armL=(40, -58 + int(osc * 40)), armR=(48, 12), wave=math.sin(ph * 6))
    else:
        parchi_v2(sd, 270, 120 + bob, 216, eyes="closed" if blink else "open", mouth="smile")
    d.text((270 * SS, 520 * SS), "Assalam-o-Alaikum!", font=F(B, 25 * SS), fill=EMM, anchor="ma")
    d.text((270 * SS, 562 * SS), "Shop Keeper", font=F(B, 46 * SS), fill=INK, anchor="ma")
    d.text((270 * SS, 632 * SS), "Aapki dukaan, ab smart — billing,", font=F(R, 21 * SS), fill=MUT, anchor="ma")
    d.text((270 * SS, 664 * SS), "khata aur stock, ek hi jagah.", font=F(R, 21 * SS), fill=MUT, anchor="ma")
    # language pills
    d.rounded_rectangle([88 * SS, 724 * SS, 262 * SS, 780 * SS], 28 * SS, fill=EM)
    d.text((175 * SS, 752 * SS), "English", font=F(B, 20 * SS), fill=WHITE, anchor="mm")
    d.rounded_rectangle([278 * SS, 724 * SS, 452 * SS, 780 * SS], 28 * SS, fill=WHITE, outline=CARDL, width=2 * SS)
    d.text((365 * SS, 752 * SS), "Roman Urdu", font=F(B, 20 * SS), fill=INK, anchor="mm")
    # CTA
    d.rounded_rectangle([52 * SS, 824 * SS, 488 * SS, 900 * SS], 16 * SS, fill=EM)
    d.text((270 * SS, 862 * SS), "Shuru Karein", font=F(B, 25 * SS), fill=WHITE, anchor="mm")
    d.text((270 * SS, 928 * SS), "No sign-up. Pehle dukaan, account baad mein.", font=F(R, 18 * SS), fill=MUT, anchor="ma")
    d.text((270 * SS, 1064 * SS), "100% offline · aapka data aapke phone mein", font=F(R, 17 * SS), fill=MUT, anchor="ma")
    return im.resize((W, H), Image.LANCZOS)

frames = [frame(t) for t in range(36)]
frames[0].save(SEQ / "welcome_parchi.gif", save_all=True, append_images=frames[1:], duration=83, loop=0)
frames[10].save(SEQ / "frame1_onboard_welcome.png")
# rebuild the onboarding strip
names = ["frame1_onboard_welcome.png", "frame2_onboard_shop.png", "frame3_onboard_choice.png", "frame4_home_first.png"]
thumbs = [Image.open(SEQ / n).resize((270, 560)) for n in names]
strip = Image.new("RGB", (4 * 270 + 50, 560 + 20), PAPER)
for i, th in enumerate(thumbs):
    strip.paste(th, (10 + i * 275, 10))
strip.save(SEQ / "onboarding_strip.png")
print("welcome + strip done:", (SEQ / "welcome_parchi.gif").stat().st_size // 1024, "KB gif")
