import sys
import numpy as np
from PIL import Image, ImageFilter
from make_frame import frame, LOGO

def glass_logo(lw):
    lg = Image.open(LOGO).convert("RGBA")
    lg = lg.resize((lw, int(lg.height * lw / lg.width)), Image.LANCZOS)
    p = max(4, lw // 60)
    A = Image.new("L", (lg.width + 2 * p, lg.height + 2 * p)); A.paste(lg.getchannel("A"), (p, p))
    a = np.asarray(A, np.float32) / 255
    h = np.asarray(A.filter(ImageFilter.GaussianBlur(lw / 700)), np.float32) / 255  # height map
    d = max(1, round(lw / 650))
    sh = np.roll(np.roll(h, d, 0), d, 1)          # sample toward the light (top-left)
    edge = h - sh
    hi = np.clip(-edge, 0, 1) * 2.4              # lit bevel (top-left of each stroke)
    lo = np.clip(edge, 0, 1) * 2.4               # shaded bevel (bottom-right)
    W_, H_ = a.shape[1], a.shape[0]
    out = np.zeros((H_, W_, 4), np.float32)
    # frosted body: faint white fill inside the strokes
    body = a * 0.0
    # combine: white highlight + body, dark shadow
    white_a = np.clip(body + hi * 0.20, 0, 1)
    dark_a = np.clip(lo * 0.11, 0, 1)
    alpha = np.clip(white_a + dark_a, 0, 1)
    rgb = np.where(white_a[..., None] >= dark_a[..., None], 255, 20)
    out[..., :3] = rgb; out[..., 3] = alpha * 255
    img = Image.fromarray(out.astype(np.uint8), "RGBA")
    # soft drop shadow beneath, as if the mark is pressed into a glass pane
    sd = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sd.putalpha(A.filter(ImageFilter.GaussianBlur(lw / 300)).point(lambda v: int(v * 0.0)))
    base = Image.new("RGBA", img.size, (0, 0, 0, 0)); base.alpha_composite(sd, (d, d)); base.alpha_composite(img)
    return base

def watermark(W, H):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    g = glass_logo(int(W * 0.42))
    layer.alpha_composite(g, ((W - g.width) // 2, (H - g.height) // 2 - int(H * 0.04)))
    layer.alpha_composite(frame(W, H))
    return layer

if __name__ == "__main__":
    out = sys.argv[1]
    for W, H in [(1920, 1080), (2576, 1449), (3840, 2160)]:
        watermark(W, H).save(f"{out}/ADS_Render_Frame_Watermark_{W}x{H}.png")
    for i, src in enumerate(sys.argv[2:]):
        r = Image.open(src).convert("RGBA"); r.alpha_composite(watermark(*r.size))
        r.convert("RGB").save(f"{out}/wm_preview{i}.jpg", quality=92)
        r.crop((r.width//4, r.height//3, 3*r.width//4, 2*r.height//3)).convert("RGB").save(f"{out}/wm_zoom{i}.jpg")
