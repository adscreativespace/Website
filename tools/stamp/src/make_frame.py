"""ADS render frame: transparent PNG overlay for Lumion stills (any 16:9 size)."""
import sys
from PIL import Image, ImageDraw, ImageFont

LOGO = "/home/claude/website/logo.png"
MONT = "/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf"
GOLD = (197, 157, 95)
WHITE = (255, 255, 255)


def font(size, weight):
    f = ImageFont.truetype(MONT, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def frame(W, H):
    u = H / 1080  # scale unit
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    # bottom shade: soft gradient into a dark band, so text reads on any render
    band = int(128 * u)
    fade = int(70 * u)
    top = H - band - fade
    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(shade)
    for y in range(top, H):
        t = min(1, (y - top) / fade) if y < H - band else 1
        d.line([(0, y), (W, y)], fill=(12, 12, 12, int(160 * t ** 1.6)))
    im.alpha_composite(shade)

    pad = int(56 * u)
    base = H - int(30 * u)  # common bottom line

    # logo, recoloured white
    lg = Image.open(LOGO).convert("RGBA")
    lh = int(60 * u)
    lg = lg.resize((int(lg.width * lh / lg.height), lh), Image.LANCZOS)
    white = Image.new("RGBA", lg.size, WHITE + (0,))
    white.putalpha(lg.getchannel("A"))

    d = ImageDraw.Draw(im)
    # tagline under the logo, gold italic
    tag = "Driven by Vision. Defined by Precision."
    ft = ImageFont.truetype(MONT.replace("[wght]", "-Italic[wght]"), int(16 * u))
    try:
        ft.set_variation_by_axes([500])
    except Exception:
        pass
    d.text((pad, base), tag, font=ft, fill=GOLD + (255,), anchor="ls")
    lx = pad - white.getchannel("A").getbbox()[0]  # align the mark's edge with the tagline
    im.alpha_composite(white, (lx, base - int(16 * u) - int(12 * u) - lh))
    d = ImageDraw.Draw(im)
    # right block: services (gold) / contact (white) / disclaimer (grey)
    x = W - pad
    f1, f2, f3 = font(int(16 * u), 600), font(int(21 * u), 500), font(int(14 * u), 400)
    l3 = "Artistic impression. Actual finishes may vary."
    l2 = "+91 70030 71858   |   adscreativespace.com"
    l1 = "ARCHITECTURE  ·  INTERIORS  ·  PLANNING"
    y3 = base - f3.getbbox(l3)[3]
    d.text((x, y3), l3, font=f3, fill=(200, 200, 200, 210), anchor="ra")
    y2 = y3 - int(10 * u) - f2.getbbox(l2)[3]
    d.text((x, y2), l2, font=f2, fill=WHITE + (255,), anchor="ra")
    y1 = y2 - int(9 * u) - f1.getbbox(l1)[3]
    d.text((x, y1), l1, font=f1, fill=GOLD + (255,), anchor="ra")
    # thin gold rule above the right block
    rw = int(52 * u)
    d.rectangle([x - rw, y1 - int(12 * u), x, y1 - int(12 * u) + max(2, int(2 * u))], fill=GOLD + (255,))
    return im


if __name__ == "__main__":
    out = sys.argv[1]
    for W, H in [(1920, 1080), (2576, 1449), (3840, 2160)]:
        frame(W, H).save(f"{out}/ADS_Render_Frame_{W}x{H}.png")
    # preview on a real render
    r = Image.open(sys.argv[2]).convert("RGBA")
    r.alpha_composite(frame(*r.size))
    r.convert("RGB").save(f"{out}/preview.jpg", quality=90)
