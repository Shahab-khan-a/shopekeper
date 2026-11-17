import os
import math
from PIL import Image, ImageDraw, ImageFilter, ImageFont

def create_item_quick_milk():
    """Creates a high-end 3D-styled fresh milk carton product avatar (512x512 PNG)."""
    size = (512, 512)
    img = Image.new('RGBA', size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    cx, cy = 256, 260

    # 1. Soft Ambient Drop Shadow underneath
    shadow = Image.new('RGBA', size, (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow)
    s_draw.ellipse([cx - 140, cy + 160, cx + 140, cy + 210], fill=(5, 30, 20, 110))
    shadow = shadow.filter(ImageFilter.GaussianBlur(16))
    img.paste(shadow, (0, 0), shadow)

    # 2. Outer Glowing Emerald Aura Pod
    aura = Image.new('RGBA', size, (0, 0, 0, 0))
    a_draw = ImageDraw.Draw(aura)
    a_draw.ellipse([cx - 170, cy - 170, cx + 170, cy + 170], fill=(16, 185, 129, 35))
    a_draw.ellipse([cx - 140, cy - 140, cx + 140, cy + 140], fill=(52, 211, 153, 50))
    aura = aura.filter(ImageFilter.GaussianBlur(24))
    img.paste(aura, (0, 0), aura)

    # 3. 3D Milk Carton Geometry
    # Body: 200px wide, 240px high
    bx0, by0 = cx - 95, cy - 60
    bx1, by1 = cx + 95, cy + 170

    # Main Body Base (Soft White Gradient)
    for y in range(int(by0), int(by1)):
        progress = (y - by0) / (by1 - by0)
        # Gradient from pristine cream-white to soft silver-gray
        r = int(255 - progress * 15)
        g = int(255 - progress * 12)
        b = int(255 - progress * 10)
        draw.line([(bx0, y), (bx1, y)], fill=(r, g, b, 255), width=1)

    # Gable Top (Roof of carton)
    # Roof points
    apex_y = by0 - 85
    peak_y = by0 - 55

    # Left roof slope
    roof_front = [
        (bx0, by0),
        (cx - 50, peak_y),
        (cx + 50, peak_y),
        (bx1, by0),
    ]
    draw.polygon(roof_front, fill=(240, 245, 245, 255))

    # Gable crest (top ridge)
    crest = [
        (cx - 45, apex_y),
        (cx + 45, apex_y),
        (cx + 50, peak_y),
        (cx - 50, peak_y),
    ]
    draw.polygon(crest, fill=(210, 230, 225, 255))

    # Crest highlight edge
    draw.line([(cx - 45, apex_y), (cx + 45, apex_y)], fill=(255, 255, 255, 255), width=3)

    # 4. Vibrant Emerald Brand Banner across middle of carton
    banner_y0 = cy - 20
    banner_y1 = cy + 90
    for y in range(int(banner_y0), int(banner_y1)):
        p = (y - banner_y0) / (banner_y1 - banner_y0)
        # Deep lush emerald gradient (#059669 to #10B981)
        r = int(5 + p * 11)
        g = int(150 + p * 35)
        b = int(105 + p * 24)
        draw.line([(bx0 + 2, y), (bx1 - 2, y)], fill=(r, g, b, 255), width=1)

    # Top & bottom gold accent pinstripes
    draw.line([(bx0 + 2, banner_y0), (bx1 - 2, banner_y0)], fill=(245, 158, 11, 255), width=3)
    draw.line([(bx0 + 2, banner_y1), (bx1 - 2, banner_y1)], fill=(245, 158, 11, 255), width=3)

    # 5. Milk Splash / Cow Icon Motif inside Banner
    # Circular emblem in center of banner
    emblem_cx = cx
    emblem_cy = (banner_y0 + banner_y1) // 2
    draw.ellipse(
        [emblem_cx - 36, emblem_cy - 36, emblem_cx + 36, emblem_cy + 36],
        fill=(255, 255, 255, 245),
        outline=(245, 158, 11, 255),
        width=2
    )

    # Cow / Pitcher droplet motif
    # Drop of milk in the circle
    drop_pts = [
        (emblem_cx, emblem_cy - 20),
        (emblem_cx + 16, emblem_cy + 10),
        (emblem_cx - 16, emblem_cy + 10),
    ]
    draw.polygon(drop_pts, fill=(5, 150, 105, 255))
    draw.ellipse(
        [emblem_cx - 16, emblem_cy - 4, emblem_cx + 16, emblem_cy + 18],
        fill=(5, 150, 105, 255)
    )
    # Inner droplet shine
    draw.ellipse(
        [emblem_cx - 8, emblem_cy + 2, emblem_cx - 2, emblem_cy + 10],
        fill=(255, 255, 255, 220)
    )

    # 6. Top Label text "PURE MILK" / "1L"
    # Small blue/cyan screw cap on roof
    cap_x = cx + 25
    cap_y = peak_y - 12
    draw.ellipse([cap_x - 16, cap_y - 8, cap_x + 16, cap_y + 8], fill=(2, 132, 199, 255))
    draw.rectangle([cap_x - 16, cap_y, cap_x + 16, cap_y + 12], fill=(3, 105, 161, 255))
    draw.ellipse([cap_x - 16, cap_y + 6, cap_x + 16, cap_y + 16], fill=(2, 132, 199, 255))

    # 7. "100% PURE" badge on lower section
    badge_y0 = banner_y1 + 18
    draw.rounded_rectangle(
        [cx - 65, badge_y0, cx + 65, badge_y0 + 26],
        radius=8,
        fill=(16, 185, 129, 30),
        outline=(5, 150, 105, 200),
        width=1
    )

    # 8. Left 3D Highlight & Right 3D Shadow bevels
    # Left vertical reflection streak
    highlight = Image.new('RGBA', size, (0, 0, 0, 0))
    h_draw = ImageDraw.Draw(highlight)
    h_draw.rectangle([bx0 + 8, by0, bx0 + 22, by1], fill=(255, 255, 255, 70))
    highlight = highlight.filter(ImageFilter.GaussianBlur(4))
    img.paste(highlight, (0, 0), highlight)

    # Right vertical shading streak
    shade = Image.new('RGBA', size, (0, 0, 0, 0))
    sh_draw = ImageDraw.Draw(shade)
    sh_draw.rectangle([bx1 - 22, by0, bx1 - 4, by1], fill=(0, 20, 15, 60))
    shade = shade.filter(ImageFilter.GaussianBlur(5))
    img.paste(shade, (0, 0), shade)

    # 9. Clean border stroke around entire carton
    carton_contour = [
        (bx0, by0),
        (cx - 50, peak_y),
        (cx - 45, apex_y),
        (cx + 45, apex_y),
        (cx + 50, peak_y),
        (bx1, by0),
        (bx1, by1),
        (bx0, by1),
        (bx0, by0)
    ]
    draw.line(carton_contour, fill=(16, 185, 129, 210), width=3)

    # 10. Floating Sparkles / Stars around avatar
    sparkles = [
        (cx - 120, cy - 80, 14),
        (cx + 125, cy - 50, 18),
        (cx - 105, cy + 90, 12),
        (cx + 115, cy + 120, 15),
    ]
    for sx, sy, sr in sparkles:
        draw.line([(sx - sr, sy), (sx + sr, sy)], fill=(250, 204, 21, 230), width=2)
        draw.line([(sx, sy - sr), (sx, sy + sr)], fill=(250, 204, 21, 230), width=2)
        draw.ellipse([sx - 3, sy - 3, sx + 3, sy + 3], fill=(255, 255, 255, 255))

    out_path = os.path.abspath('assets/images/item-quick-milk.png')
    img.save(out_path, 'PNG')
    print(f"Created: {out_path} ({os.path.getsize(out_path)} bytes)")

def create_avatar_quick_sale():
    """Creates a dedicated 3D Quick Sale guide avatar (assets/images/avatar-quick-sale.jpg)."""
    base_src = os.path.abspath('assets/images/mascot-ustad-welcoming.jpg')
    if not os.path.exists(base_src):
        print(f"Base not found: {base_src}")
        return

    base = Image.open(base_src).convert('RGB')
    w, h = base.size

    # Composite a subtle Quick-Sale lightning / cart badge on top right
    overlay = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    # Circular badge on bottom-right of avatar
    bx, by, br = int(w * 0.78), int(h * 0.78), int(w * 0.16)
    d.ellipse([bx - br, by - br, bx + br, by + br], fill=(6, 78, 59, 245), outline=(16, 185, 129, 255), width=6)
    
    # Inner golden ring
    d.ellipse([bx - br + 8, by - br + 8, bx + br - 8, by + br - 8], fill=(16, 185, 129, 230), outline=(245, 158, 11, 255), width=4)

    # Shopping cart / barcode symbol in center of badge
    # Draw shopping cart
    cw = int(br * 0.6)
    ch = int(br * 0.5)
    cx, cy = bx, by
    # Cart basket
    d.line([(cx - cw//2, cy - ch//2), (cx - cw//4, cy - ch//2)], fill=(255, 255, 255, 255), width=5)
    d.line([(cx - cw//4, cy - ch//2), (cx + cw//3, cy - ch//4)], fill=(255, 255, 255, 255), width=5)
    d.line([(cx + cw//3, cy - ch//4), (cx + cw//4, cy + ch//4)], fill=(255, 255, 255, 255), width=5)
    d.line([(cx + cw//4, cy + ch//4), (cx - cw//4, cy + ch//4)], fill=(255, 255, 255, 255), width=5)
    d.line([(cx - cw//4, cy + ch//4), (cx - cw//3, cy - ch//3)], fill=(255, 255, 255, 255), width=5)
    # Cart wheels
    d.ellipse([cx - cw//4 - 5, cy + ch//3, cx - cw//4 + 5, cy + ch//3 + 10], fill=(255, 255, 255, 255))
    d.ellipse([cx + cw//5 - 5, cy + ch//3, cx + cw//5 + 5, cy + ch//3 + 10], fill=(255, 255, 255, 255))

    # Convert base to RGBA, blend overlay, save as JPG
    base_rgba = base.convert('RGBA')
    combined = Image.alpha_composite(base_rgba, overlay).convert('RGB')

    out_path = os.path.abspath('assets/images/avatar-quick-sale.jpg')
    combined.save(out_path, 'JPEG', quality=95)
    print(f"Created: {out_path} ({os.path.getsize(out_path)} bytes)")

if __name__ == '__main__':
    create_item_quick_milk()
    create_avatar_quick_sale()
