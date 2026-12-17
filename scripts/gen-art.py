# -*- coding: utf-8 -*-
"""Generate original procedural poster/banner illustrations for 金曲年代 ENCORE (no external assets, no text baked in)."""
import os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'art')
os.makedirs(OUT, exist_ok=True)

def hexc(s):
    s = s.lstrip('#'); return tuple(int(s[i:i+2], 16) for i in (0, 2, 4))

def gradient(w, h, stops, direction='v'):
    """stops: [(pos0-1, '#hex'), ...]"""
    arr = np.zeros((h, w, 3), dtype=np.float32)
    if direction == 'v':
        t = np.linspace(0, 1, h, dtype=np.float32)[:, None]
        tt = np.broadcast_to(t, (h, w))
    elif direction == 'h':
        t = np.linspace(0, 1, w, dtype=np.float32)[None, :]
        tt = np.broadcast_to(t, (h, w))
    else:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        tt = (xx / max(1, w - 1) * 0.55 + yy / max(1, h - 1) * 0.45)
    pos = [p for p, _ in stops]; cols = [np.array(hexc(c), dtype=np.float32) for _, c in stops]
    for ch in range(3):
        arr[..., ch] = np.interp(tt, pos, [c[ch] for c in cols])
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB')

def apply_grain(img, amount=7.0, seed=1):
    rng = np.random.default_rng(seed)
    a = np.asarray(img).astype(np.float32)
    n = rng.normal(0, amount, (a.shape[0], a.shape[1], 1)).astype(np.float32)
    a = np.clip(a + n, 0, 255).astype(np.uint8)
    return Image.fromarray(a, 'RGB')

def vignette(img, strength=0.35):
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = (xx - w / 2) / (w / 2); dy = (yy - h / 2) / (h / 2)
    r = np.sqrt(dx * dx + dy * dy) / 1.414
    mask = np.clip(1 - strength * (r ** 2.2), 0.0, 1.0)[..., None]
    a = np.asarray(img).astype(np.float32) * mask
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB')

def new_canvas(w, h, stops, direction='v'):
    return gradient(w, h, stops, direction).convert('RGBA')

def layer(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))

def glow(canvas, lay, radius=16, alpha=0.75):
    blurred = lay.filter(ImageFilter.GaussianBlur(radius))
    if alpha < 1.0:
        r, g, b, a = blurred.split(); a = a.point(lambda v: int(v * alpha)); blurred = Image.merge('RGBA', (r, g, b, a))
    return Image.alpha_composite(canvas, blurred)

def comp(canvas, lay):
    return Image.alpha_composite(canvas, lay)

def rgba(c, a=255):
    r, g, b = hexc(c) if isinstance(c, str) else c
    return (r, g, b, a)

def skyline(d, w, base_y, h, color, seed=1, windows=None, win_alpha=150, min_h=0.25, max_h=1.0, building_w=(38, 96)):
    rng = random.Random(seed)
    x = -20
    win_cols = windows or ['#ffd98a']
    while x < w + 20:
        bw = rng.randint(*building_w)
        bh = int(h * rng.uniform(min_h, max_h))
        top = base_y - bh
        d.rectangle([x, top, x + bw, base_y], fill=rgba(color))
        # roof details
        r = rng.random()
        if r < 0.22:
            d.rectangle([x + bw * 0.35, top - bh * 0.12, x + bw * 0.65, top], fill=rgba(color))
            d.line([x + bw * 0.5, top - bh * 0.12, x + bw * 0.5, top - bh * 0.25], fill=rgba(color), width=3)
        elif r < 0.38:
            d.polygon([(x, top), (x + bw * 0.5, top - min(26, bh * 0.14)), (x + bw, top)], fill=rgba(color))
        elif r < 0.5:
            d.rectangle([x + bw * 0.2, top - 12, x + bw * 0.45, top], fill=rgba(color))
        # windows
        if win_alpha > 0:
            cols = max(1, bw // 15); rows = max(1, bh // 19)
            for cx in range(cols):
                for ry in range(rows):
                    if rng.random() < 0.34:
                        wx = x + 6 + cx * (bw - 12) / max(1, cols)
                        wy = top + 8 + ry * (bh - 10) / max(1, rows)
                        wc = win_cols[rng.randrange(len(win_cols))]
                        d.rectangle([wx, wy, wx + 5, wy + 7], fill=rgba(wc, win_alpha))
        x += bw + rng.randint(2, 12)

def vinyl(canvas, cx, cy, r, label='#c8412d', label2='#f4d28a', dark='#120d0b', sheen='#fff4dc', groove_alpha=70):
    lay = layer(*canvas.size); d = ImageDraw.Draw(lay)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=rgba(dark, 245))
    for i in range(1, 15):
        rr = r * (0.38 + i * 0.043)
        if rr < r - 2:
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=(255, 255, 255, groove_alpha), width=max(1, int(r * 0.005)))
    # sheen wedges
    for ang in (-150, -30):
        a0 = math.radians(ang); a1 = math.radians(ang + 26)
        pts = [(cx, cy), (cx + r * math.cos(a0), cy + r * math.sin(a0)), (cx + r * math.cos((a0 + a1) / 2), cy + r * math.sin((a0 + a1) / 2)), (cx + r * math.cos(a1), cy + r * math.sin(a1))]
        d.polygon(pts, fill=rgba(sheen, 28))
    # label
    lr = r * 0.34
    d.ellipse([cx - lr, cy - lr, cx + lr, cy + lr], fill=rgba(label, 255))
    d.ellipse([cx - lr * 0.8, cy - lr * 0.8, cx + lr * 0.8, cy + lr * 0.8], outline=rgba(label2, 220), width=max(2, int(r * 0.012)))
    d.ellipse([cx - lr * 0.32, cy - lr * 0.32, cx + lr * 0.32, cy + lr * 0.32], fill=rgba(dark, 230))
    d.ellipse([cx - lr * 0.1, cy - lr * 0.1, cx + lr * 0.1, cy + lr * 0.1], fill=rgba(label2, 255))
    lay = lay.rotate(0)
    canvas = glow(canvas, lay, radius=max(8, int(r * 0.05)), alpha=0.35)
    return comp(canvas, lay)

def sunburst(d, cx, cy, r, n, color, alpha=36, start=0.0):
    for i in range(n):
        a0 = start + i * 2 * math.pi / n; a1 = a0 + math.pi / n
        d.polygon([(cx, cy), (cx + r * math.cos(a0), cy + r * math.sin(a0)), (cx + r * math.cos(a1), cy + r * math.sin(a1))], fill=rgba(color, alpha))

def bokeh(lay, w, h, n, colors, rng, rmin=8, rmax=42, alpha=(22, 70)):
    d = ImageDraw.Draw(lay)
    for _ in range(n):
        x = rng.uniform(0, w); y = rng.uniform(0, h); r = rng.uniform(rmin, rmax)
        c = colors[rng.randrange(len(colors))]
        d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(c, rng.randint(*alpha)))

def equalizer(d, x, y, w, h, n, seed, colors, bar_alpha=220, min_h=0.12):
    rng = random.Random(seed)
    gap = w / n * 0.32
    bw = w / n - gap
    for i in range(n):
        bh = h * (min_h + (1 - min_h) * (0.5 + 0.5 * math.sin(i * 0.72 + rng.uniform(0, 0.6))) * rng.uniform(0.72, 1.0))
        c = colors[i % len(colors)]
        bx = x + i * (w / n) + gap / 2
        d.rounded_rectangle([bx, y + h - bh, bx + bw, y + h], radius=max(2, bw * 0.22), fill=rgba(c, bar_alpha))

def light_beams(canvas, w, h, specs):
    lay = layer(w, h); d = ImageDraw.Draw(lay)
    for (x0, y0, x1, y1, x2, y2, color, alpha) in specs:
        d.polygon([(x0, y0), (x1, y1), (x2, y2)], fill=rgba(color, alpha))
    lay = lay.filter(ImageFilter.GaussianBlur(14))
    return comp(glow(canvas, lay, 26, 0.5), lay)

def finish(canvas, name, grain_amt=6.0, vig=0.32, seed=1):
    img = vignette(canvas.convert('RGB'), vig)
    img = apply_grain(img, grain_amt, seed)
    img.save(os.path.join(OUT, name), optimize=True)
    print('art', name, img.size, round(os.path.getsize(os.path.join(OUT, name)) / 1024), 'KB', flush=True)

def stars(d, w, h, n, rng, colors, ymax=None, alpha=(90, 230)):
    for _ in range(n):
        x = rng.uniform(0, w); y = rng.uniform(0, ymax or h); r = rng.uniform(0.8, 2.6)
        c = colors[rng.randrange(len(colors))]
        d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(c, rng.randint(*alpha)))
        if rng.random() < 0.12:
            d.line([x - r * 3, y, x + r * 3, y], fill=rgba(c, 120), width=1); d.line([x, y - r * 3, x, y + r * 3], fill=rgba(c, 120), width=1)

def synth_sun(canvas, cx, cy, r, top='#ffe08a', bot='#f2545b', stripes=7, dark='#2a1244'):
    lay = layer(*canvas.size); d = ImageDraw.Draw(lay)
    # vertical gradient circle via mask
    yy, xx = np.mgrid[0:canvas.size[1], 0:canvas.size[0]].astype(np.float32)
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    mask = np.clip((r - dist) / 2.0, 0, 1)
    t = np.clip((yy - (cy - r)) / (2 * r), 0, 1)
    c1 = np.array(hexc(top), dtype=np.float32); c2 = np.array(hexc(bot), dtype=np.float32)
    rgb = c1[None, None, :] * (1 - t[..., None]) + c2[None, None, :] * t[..., None]
    arr = np.zeros((canvas.size[1], canvas.size[0], 4), dtype=np.float32)
    arr[..., :3] = rgb; arr[..., 3] = mask * 255
    sun = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
    canvas = comp(canvas, sun)
    # horizontal stripes cutting lower half
    lay2 = layer(*canvas.size); d2 = ImageDraw.Draw(lay2)
    for i in range(stripes):
        yy0 = cy + r * 0.06 + i * (r * 0.9 / stripes) * 0.95
        th = max(2, r * 0.022 + i * r * 0.006)
        d2.rectangle([cx - r, yy0, cx + r, yy0 + th], fill=rgba(dark, 255))
    # mask stripes to circle only
    sm = Image.new('L', canvas.size, 0); ImageDraw.Draw(sm).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    lay2.putalpha(Image.composite(lay2.split()[3], Image.new('L', canvas.size, 0), sm))
    return comp(canvas, lay2)

# ---------------------------------------------------------------------------------------------
# Individual artworks
# ---------------------------------------------------------------------------------------------
def make_splash():
    W, H = 1920, 1080
    c = new_canvas(W, H, [(0, '#0b0d24'), (0.32, '#23163f'), (0.58, '#7a2848'), (0.78, '#d8563c'), (1, '#f5a84c')], 'v')
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    rng = random.Random(11)
    stars(d, W, H, 160, rng, ['#fff3d0', '#ffd3a8', '#bcd4ff'], ymax=430)
    c = comp(c, lay)
    c = synth_sun(c, 1260, 470, 240, '#ffe596', '#ef3e5a', 7, '#2a123a')
    # searchlights from left
    c = light_beams(c, W, H, [(180, 760, 760, 90, 900, 180, '#ffd78a', 26), (420, 800, 1180, 70, 1300, 120, '#ff9d6a', 20), (880, 800, 1700, 120, 1810, 210, '#b9a6ff', 16)])
    # skyline layers
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    skyline(d, W, 930, 330, '#3b1e48', seed=5, windows=['#ffd484', '#ff9f6e'], win_alpha=95, min_h=0.25, max_h=0.85, building_w=(44, 110))
    c = comp(c, lay)
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    skyline(d, W, 985, 360, '#1d102c', seed=8, windows=['#ffd484', '#ffe9b8', '#ff8f6a'], win_alpha=150, min_h=0.3, max_h=1.0, building_w=(38, 96))
    c = comp(c, lay)
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    skyline(d, W, 1080, 300, '#0c0818', seed=12, windows=['#ffd484'], win_alpha=120, min_h=0.3, max_h=0.95, building_w=(52, 130))
    c = comp(c, lay)
    # street glow reflections
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    for i in range(26):
        x = rng.uniform(900, 1800); y = rng.uniform(1000, 1075); ww = rng.uniform(18, 60)
        d.rectangle([x, y, x + ww, y + rng.uniform(2, 5)], fill=rgba('#ffb066', rng.randint(40, 120)))
    c = glow(c, lay, 6, 0.5); c = comp(c, lay)
    # vinyl hero
    c = vinyl(c, 1470, 690, 250, '#c8412d', '#f4d28a')
    # bottom equalizer silhouette
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    equalizer(d, 60, 960, 700, 90, 48, 21, ['#ffcf7a', '#ff8a5c', '#f4d28a'], 150, 0.15)
    c = comp(c, lay)
    # bokeh
    lay = layer(W, H); bokeh(lay, W, H, 46, ['#ffd58a', '#ff9a6a', '#ff6a7a', '#ffe9c4'], rng, 8, 34, (18, 58))
    c = comp(c, lay)
    # left readability darkening
    grad = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ga = np.zeros((H, W, 4), dtype=np.float32)
    ga[..., 0:3] = [10, 8, 18]
    ga[..., 3] = np.clip((1 - np.linspace(0, 1, W, dtype=np.float32)[None, :]) ** 1.3 * 185, 0, 200)
    c = comp(c, Image.fromarray(ga.astype(np.uint8), 'RGBA'))
    finish(c, 'splash.png', 5.5, 0.3, 3)

def make_menu_bg():
    W, H = 1920, 1080
    c = new_canvas(W, H, [(0, '#120b1f'), (0.35, '#35163a'), (0.65, '#8f2e3f'), (0.85, '#d35c3f'), (1, '#f29b4c')], 'v')
    lay = layer(W, H); d = ImageDraw.Draw(lay); rng = random.Random(22)
    stars(d, W, H, 90, rng, ['#fff1d0', '#ffd0a0'], ymax=360, alpha=(70, 180))
    c = comp(c, lay)
    c = light_beams(c, W, H, [(1500, 700, 900, 40, 1060, 20, '#ffd58a', 20), (1650, 720, 1320, 40, 1520, 20, '#ff9c7a', 16)])
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    skyline(d, W, 1010, 320, '#3a1c40', seed=3, windows=['#ffd484', '#ff9b6c'], win_alpha=80, building_w=(50, 120))
    skyline(d, W, 1080, 330, '#160e24', seed=6, windows=['#ffd484', '#ffe7b4'], win_alpha=140, building_w=(44, 110))
    c = comp(c, lay)
    # big vinyl right
    c = vinyl(c, 1480, 560, 300, '#b8342c', '#f4d28a')
    # neon sound wave lines
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    for k, col in enumerate(['#ffb26b', '#ff7a6b', '#ffd98a']):
        pts = []
        for x in range(0, W, 12):
            y = 760 + k * 34 + math.sin(x * 0.012 + k * 1.7) * 26 * math.sin(x * 0.004 + 1) + math.sin(x * 0.03) * 6
            pts.append((x, y))
        d.line(pts, fill=rgba(col, 120 - k * 25), width=4)
    c = glow(c, lay, 6, 0.4); c = comp(c, lay)
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    equalizer(d, 110, 900, 1720, 110, 90, 33, ['#ffce7c', '#ff8d63', '#ffdca6', '#ff6a7a'], 150, 0.12)
    c = comp(c, lay)
    lay = layer(W, H); bokeh(lay, W, H, 38, ['#ffd58a', '#ff9a6a', '#ff6a7a', '#ffe9c4'], rng, 8, 32, (16, 54))
    c = comp(c, lay)
    # left dark readability overlay
    ga = np.zeros((H, W, 4), dtype=np.float32); ga[..., 0:3] = [16, 10, 22]
    ga[..., 3] = np.clip((1 - np.linspace(0, 1, W, dtype=np.float32)[None, :]) ** 1.15 * 200, 0, 210)
    c = comp(c, Image.fromarray(ga.astype(np.uint8), 'RGBA'))
    finish(c, 'menu_bg.png', 5.5, 0.3, 4)

def era_common(decade, palette, seed, motif_fn, title_hint=''):
    W, H = 1920, 560
    c = new_canvas(W, H, palette, 'diag')
    lay = layer(W, H); d = ImageDraw.Draw(lay); rng = random.Random(seed)
    stars(d, W, H, 70, rng, ['#ffffff', '#ffe9c8'], ymax=H * 0.7, alpha=(40, 150))
    c = comp(c, lay)
    c = motif_fn(c, W, H, rng, seed)
    # skyline bottom
    lay = layer(W, H); d = ImageDraw.Draw(lay)
    skyline(d, W, H + 6, 170, '#ffffff', seed=seed + 3, windows=['#fff4d8'], win_alpha=0, min_h=0.28, max_h=0.9, building_w=(46, 110))
    # make skyline subtle via alpha overlay
    r, g, b, a = lay.split(); a = a.point(lambda v: int(v * 0.22)); lay = Image.merge('RGBA', (r, g, b, a))
    c = comp(c, lay)
    lay = layer(W, H); bokeh(lay, W, H, 22, ['#ffffff', '#ffe9c8'], rng, 8, 30, (10, 36))
    c = comp(c, lay)
    finish(c, f'era_{decade}.png', 5.0, 0.25, seed)

def era_1950():
    pal = [(0, '#2a1c12'), (0.45, '#7a4a26'), (0.78, '#c98d4e'), (1, '#f2dfb8')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        sunburst(d, 260, H + 60, 680, 26, '#ffe9c0', 26, start=0.2)
        sunburst(d, 260, H + 60, 680, 26, '#ffe9c0', 18, start=0.2 + math.pi / 26)
        c = comp(c, lay)
        # vintage microphone silhouette right
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        mx, my = 1660, 210
        d.rounded_rectangle([mx - 62, my - 92, mx + 62, my + 86], radius=60, fill=rgba('#2a1a10', 240))
        for i in range(7):
            yy = my - 70 + i * 22
            d.line([mx - 46, yy, mx + 46, yy], fill=rgba('#f2c883', 110), width=4)
        d.line([mx, my + 86, mx, my + 210], fill=rgba('#2a1a10', 240), width=14)
        d.arc([mx - 90, my + 130, mx + 90, my + 250], 20, 160, fill=rgba('#2a1a10', 240), width=14)
        d.rounded_rectangle([mx - 120, my + 240, mx + 120, my + 266], radius=10, fill=rgba('#2a1a10', 240))
        c = comp(c, lay)
        c = vinyl(c, 1240, 300, 150, '#7a2e1e', '#f2d38a', dark='#1a120c')
        return c
    era_common(1950, pal, 51, motif)

def era_1960():
    pal = [(0, '#0f3a40'), (0.42, '#1f6b6b'), (0.74, '#df8a3c'), (1, '#f3d9a2')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        # concentric mod targets
        for (cx, cy, r, col) in [(330, 300, 190, '#e4573d'), (1560, 200, 130, '#f2c14e'), (1080, 420, 90, '#f2ead8')]:
            for k, rr in enumerate([r, r * 0.66, r * 0.33]):
                d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=rgba(col if k % 2 == 0 else '#102a33', 235 if k % 2 == 0 else 180))
        c = comp(c, lay)
        # radio waves & electric guitar-ish diagonal beam
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for k in range(5):
            rr = 120 + k * 44
            d.arc([1720 - rr, 420 - rr, 1720 + rr, 420 + rr], 190, 290, fill=rgba('#f6e7c8', 120 - k * 16), width=7)
        d.line([(820, 520), (1400, 80)], fill=rgba('#f2c14e', 90), width=8)
        c = comp(c, lay)
        c = vinyl(c, 840, 330, 150, '#e4573d', '#f2ead8', dark='#0e1a1c')
        return c
    era_common(1960, pal, 62, motif)

def era_1970():
    pal = [(0, '#2a130c'), (0.4, '#7d3316'), (0.75, '#d1692a'), (1, '#f4b860')]
    def motif(c, W, H, rng, seed):
        # groovy wave stripes
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for k in range(12):
            y0 = 100 + k * 26
            pts = [(x, y0 + math.sin(x * 0.006 + k * 0.5) * (50 + k * 4) + math.sin(x * 0.013 + k) * 16) for x in range(0, W, 16)]
            d.line(pts, fill=rgba(['#f4b860', '#e57f3b', '#f9d488', '#b44b25'][k % 4], 70), width=10)
        c = comp(c, lay)
        # disco ball
        cx, cy, r = 1420, 250, 170
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        d.ellipse([cx - r - 16, cy - r - 16, cx + r + 16, cy + r + 16], fill=rgba('#ffe9a8', 28))
        c = glow(c, lay, 18, 0.5); c = comp(c, lay)
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for iy in range(-5, 6):
            for ix in range(-5, 6):
                if (ix * ix + iy * iy) > 27: continue
                px = cx + ix * 52 + (26 if iy % 2 else 0); py = cy + iy * 30
                if (px - cx) ** 2 + (py - cy) ** 2 > (r * 1.02) ** 2: continue
                shade = 0.45 + 0.55 * (1 - (ix + 3.5) / 9.0) * (0.6 + 0.4 * math.cos(iy * 0.8))
                base = np.array(hexc('#f7c66a' if (ix + iy) % 2 == 0 else '#d98a3c'), dtype=np.float32) * shade
                d.rectangle([px - 22, py - 12, px + 22, py + 12], fill=rgba(tuple(int(v) for v in np.clip(base, 0, 255)), 240))
        c = comp(c, lay)
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        d.line([cx, 0, cx, cy - r + 20], fill=rgba('#f2d28a', 190), width=4)
        # sparkles
        for _ in range(16):
            a = rng.uniform(0, 2 * math.pi); rr = rng.uniform(r * 1.1, r * 1.7)
            sx = cx + math.cos(a) * rr; sy = cy + math.sin(a) * rr * 0.8
            s = rng.uniform(5, 12)
            d.line([sx - s, sy, sx + s, sy], fill=rgba('#fff2c4', 170), width=3); d.line([sx, sy - s, sx, sy + s], fill=rgba('#fff2c4', 170), width=3)
        c = comp(c, lay)
        c = vinyl(c, 360, 320, 140, '#f2b84b', '#7d3316', dark='#1e0e09')
        return c
    era_common(1970, pal, 73, motif)

def era_1980():
    pal = [(0, '#150a2e'), (0.4, '#3a1260'), (0.72, '#a12a6e'), (1, '#ff7a59')]
    def motif(c, W, H, rng, seed):
        c = synth_sun(c, 1280, 250, 190, '#ffe58a', '#ff3d7f', 7, '#210d3d')
        # neon perspective grid floor
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        horizon = 380
        for i in range(-14, 15):
            x_bot = 1280 + i * 170; d.line([(1280 + i * 14, horizon), (x_bot, H + 20)], fill=rgba('#37e0ff', 95), width=3)
        for k in range(1, 9):
            y = horizon + (H - horizon) * (k / 8.0) ** 2.0
            d.line([(0, y), (W, y)], fill=rgba('#ff4fd8', 85), width=3)
        c = glow(c, lay, 6, 0.45); c = comp(c, lay)
        # cassette silhouette left
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        x0, y0, ww, hh = 220, 180, 420, 265
        d.rounded_rectangle([x0, y0, x0 + ww, y0 + hh], radius=22, fill=rgba('#1a0f33', 235), outline=rgba('#ff7ad9', 200), width=5)
        d.rounded_rectangle([x0 + 42, y0 + 42, x0 + ww - 42, y0 + hh - 78], radius=18, fill=rgba('#2c1a52', 240), outline=rgba('#ffd58a', 190), width=4)
        for cx in (x0 + 132, x0 + ww - 132):
            d.ellipse([cx - 40, y0 + 108, cx + 40, y0 + 188], fill=rgba('#120a22', 250), outline=rgba('#ffd58a', 220), width=4)
            d.ellipse([cx - 12, y0 + 136, cx + 12, y0 + 160], fill=rgba('#ff7ad9', 240))
        d.polygon([(x0 + 76, y0 + hh), (x0 + 118, y0 + hh - 52), (x0 + ww - 118, y0 + hh - 52), (x0 + ww - 76, y0 + hh)], fill=rgba('#2c1a52', 240), outline=rgba('#37e0ff', 170))
        for i in range(5):
            d.ellipse([x0 + 140 + i * 36, y0 + hh - 34, x0 + 154 + i * 36, y0 + hh - 20], fill=rgba('#ffd58a', 220))
        c = glow(c, lay, 10, 0.5); c = comp(c, lay)
        # synth keys accent
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for i in range(14):
            kx = 1680 + i * 0
        for i in range(11):
            x = 700 + i * 40
            d.rectangle([x, 440, x + 32, 520], fill=rgba('#f8efe0', 200), outline=rgba('#2a1244', 180))
            if i % 7 not in (2, 6):
                d.rectangle([x + 20, 440, x + 32, 488], fill=rgba('#1a0f33', 235))
        c = comp(c, lay)
        return c
    era_common(1980, pal, 84, motif)

def era_1990():
    pal = [(0, '#0a1f2e'), (0.42, '#12495a'), (0.76, '#2f8f7a'), (1, '#b7e36a')]
    def motif(c, W, H, rng, seed):
        # CD disc
        cx, cy, r = 1500, 270, 185
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=rgba('#d7e2ea', 245))
        for k in range(18):
            a0 = k * 2 * math.pi / 18; a1 = a0 + math.pi / 18
            col = ['#7de3ff', '#b5a6ff', '#ff9ad5', '#ffe68a', '#97ffcb'][k % 5]
            r0 = r * 0.42; r1 = r * 0.96
            d.polygon([(cx + r0 * math.cos(a0), cy + r0 * math.sin(a0)), (cx + r1 * math.cos(a0), cy + r1 * math.sin(a0)), (cx + r1 * math.cos(a1), cy + r1 * math.sin(a1)), (cx + r0 * math.cos(a1), cy + r0 * math.sin(a1))], fill=rgba(col, 70))
        d.ellipse([cx - r * 0.42, cy - r * 0.42, cx + r * 0.42, cy + r * 0.42], fill=rgba('#0c2a36', 240))
        d.ellipse([cx - r * 0.17, cy - r * 0.17, cx + r * 0.17, cy + r * 0.17], fill=rgba('#d7e2ea', 240))
        d.ellipse([cx - r * 0.06, cy - r * 0.06, cx + r * 0.06, cy + r * 0.06], fill=rgba('#0c2a36', 240))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=rgba('#ffffff', 200), width=5)
        c = glow(c, lay, 14, 0.45); c = comp(c, lay)
        # checker band + boombox speaker circles
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for i in range(36):
            for j in range(2):
                if (i + j) % 2 == 0:
                    d.rectangle([i * 54, 420 + j * 28, i * 54 + 54, 420 + j * 28 + 28], fill=rgba('#0a1f2e', 110))
        c = comp(c, lay)
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for k, (bx, br) in enumerate([(300, 150), (620, 96)]):
            d.ellipse([bx - br, 290 - br, bx + br, 290 + br], fill=rgba('#0c2a36', 230), outline=rgba('#ffe68a', 190), width=6)
            d.ellipse([bx - br * 0.62, 290 - br * 0.62, bx + br * 0.62, 290 + br * 0.62], outline=rgba('#7de3ff', 180), width=5)
            d.ellipse([bx - br * 0.24, 290 - br * 0.24, bx + br * 0.24, 290 + br * 0.24], fill=rgba('#b7e36a', 200))
        c = comp(c, lay)
        return c
    era_common(1990, pal, 95, motif)

def era_2000():
    pal = [(0, '#0a1430'), (0.4, '#173a73'), (0.74, '#3d7ec9'), (1, '#f2a65a')]
    def motif(c, W, H, rng, seed):
        # music player + headphones
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        x0, y0 = 1260, 110
        d.rounded_rectangle([x0, y0, x0 + 250, y0 + 380], radius=34, fill=rgba('#eef3fa', 235), outline=rgba('#9fb3cc', 220), width=5)
        d.rounded_rectangle([x0 + 34, y0 + 40, x0 + 216, y0 + 200], radius=12, fill=rgba('#12224a', 250))
        equalizer(d, x0 + 52, y0 + 108, 146, 74, 12, 9, ['#59b7ff', '#9be0ff', '#ffd27a'], 220, 0.2)
        d.ellipse([x0 + 125, y0 + 244, x0 + 125 + 74, y0 + 244 + 74], fill=rgba('#c3cfdd', 240))
        d.ellipse([x0 + 147, y0 + 266, x0 + 177, y0 + 296], outline=rgba('#5b6b80', 200), width=5)
        d.rounded_rectangle([x0 + 82, y0 + 340, x0 + 168, y0 + 356], radius=8, fill=rgba('#b6c3d4', 230))
        # headphone arc
        d.arc([x0 - 130, y0 + 10, x0 + 380, y0 + 370], 185, 355, fill=rgba('#f2a65a', 220), width=22)
        d.rounded_rectangle([x0 - 128, y0 + 180, x0 - 64, y0 + 310], radius=26, fill=rgba('#f2a65a', 230))
        d.rounded_rectangle([x0 + 314, y0 + 180, x0 + 378, y0 + 310], radius=26, fill=rgba('#f2a65a', 230))
        c = glow(c, lay, 12, 0.4); c = comp(c, lay)
        # pixel equalizer bars left
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for i in range(26):
            bh = int(55 + 190 * abs(math.sin(i * 0.55 + 0.6)) + 30 * math.sin(i * 1.7))
            for k in range(bh // 22):
                d.rectangle([130 + i * 30, 500 - k * 24, 150 + i * 30, 516 - k * 24], fill=rgba(['#9be0ff', '#59b7ff', '#ffd27a'][k % 3], 150))
        c = comp(c, lay)
        return c
    era_common(2000, pal, 106, motif)

def era_2010():
    pal = [(0, '#0b2230'), (0.38, '#155e75'), (0.7, '#38bdf8'), (1, '#ffd166')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        # phone
        x0, y0 = 1380, 50
        d.rounded_rectangle([x0, y0, x0 + 230, y0 + 470], radius=40, fill=rgba('#0d1424', 245), outline=rgba('#e9f6ff', 220), width=6)
        d.rounded_rectangle([x0 + 16, y0 + 42, x0 + 214, y0 + 430], radius=26, fill=rgba('#1b2f57', 250))
        d.ellipse([x0 + 75, y0 + 150, x0 + 155, y0 + 230], fill=rgba('#ff5fa2', 235))
        d.polygon([(x0 + 106, y0 + 168), (x0 + 106, y0 + 212), (x0 + 140, y0 + 190)], fill=rgba('#ffffff', 245))
        # progress bar
        d.rounded_rectangle([x0 + 40, y0 + 278, x0 + 190, y0 + 290], radius=6, fill=rgba('#ffffff', 70))
        d.rounded_rectangle([x0 + 40, y0 + 278, x0 + 140, y0 + 290], radius=6, fill=rgba('#38bdf8', 245))
        # stream waves
        for k in range(4):
            rr = 90 + k * 48
            d.arc([x0 - rr, y0 + 60 - rr, x0 + rr, y0 + 60 + rr], 200, 340, fill=rgba('#e9f6ff', 90 - k * 16), width=7)
        c = glow(c, lay, 12, 0.35); c = comp(c, lay)
        # clouds/bubbles + equalizer
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for (cx, cy, r) in [(240, 140, 46), (340, 110, 34), (520, 400, 56), (1080, 120, 30), (1150, 150, 22)]:
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=rgba('#ffffff', 26), outline=rgba('#bdefff', 110), width=3)
        equalizer(d, 170, 250, 760, 150, 28, 15, ['#ff5fa2', '#ffd166', '#bdefff', '#38bdf8'], 190, 0.18)
        c = comp(c, lay)
        return c
    era_common(2010, pal, 117, motif)

def era_2020():
    pal = [(0, '#120b2e'), (0.4, '#2e1065'), (0.72, '#0f766e'), (1, '#38e8c8')]
    def motif(c, W, H, rng, seed):
        # wire globe + network arcs
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        gx, gy, gr = 1450, 270, 175
        d.ellipse([gx - gr, gy - gr, gx + gr, gy + gr], fill=rgba('#0d1b2e', 150), outline=rgba('#7ff5e3', 200), width=5)
        for k in range(1, 6):
            rx = gr * abs(math.cos(k * math.pi / 12)); d.ellipse([gx - rx, gy - gr, gx + rx, gy + gr], outline=rgba('#7ff5e3', 110), width=3)
        for k in range(-2, 3):
            yy = gy + k * gr * 0.36; half = math.sqrt(max(0, gr * gr - (yy - gy) ** 2))
            d.line([gx - half, yy, gx + half, yy], fill=rgba('#7ff5e3', 110), width=3)
        pts = [(gx, gy), (gx - 100, gy - 60), (gx + 90, gy - 110), (gx + 50, gy + 90), (gx - 70, gy + 105)]
        for i in range(len(pts) - 1):
            x0, y0 = pts[i]; x1, y1 = pts[i + 1]
            mx = (x0 + x1) / 2; my = min(y0, y1) - 70
            for t in np.linspace(0, 1, 22):
                px = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t ** 2 * x1; py = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t ** 2 * y1
                d.ellipse([px - 2.5, py - 2.5, px + 2.5, py + 2.5], fill=rgba('#ff7ad9', 190))
        for (px, py) in pts:
            d.ellipse([px - 7, py - 7, px + 7, py + 7], fill=rgba('#ffe58a', 240))
        c = glow(c, lay, 10, 0.4); c = comp(c, lay)
        # vertical short-video card
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        x0, y0 = 240, 80
        d.rounded_rectangle([x0, y0, x0 + 210, y0 + 390], radius=30, fill=rgba('#0c0f2a', 235), outline=rgba('#ff7ad9', 190), width=5)
        d.rounded_rectangle([x0 + 18, y0 + 22, x0 + 192, y0 + 320], radius=18, fill=rgba('#3b1d6e', 240))
        d.polygon([(x0 + 86, y0 + 130), (x0 + 86, y0 + 212), (x0 + 150, y0 + 171)], fill=rgba('#ffffff', 235))
        for i, col in enumerate(['#ff7ad9', '#7ff5e3', '#ffe58a']):
            d.ellipse([x0 + 112 + i * 26, y0 + 338, x0 + 128 + i * 26, y0 + 354], fill=rgba(col, 220))
        c = glow(c, lay, 10, 0.4); c = comp(c, lay)
        # soundwave
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for i in range(70):
            x = 580 + i * 14
            hh = 14 + 54 * abs(math.sin(i * 0.4 + 1.2)) * abs(math.cos(i * 0.17))
            d.rounded_rectangle([x, 300 - hh, x + 6, 300 + hh], radius=3, fill=rgba('#7ff5e3', 150))
        c = comp(c, lay)
        return c
    era_common(2020, pal, 128, motif)

# ---------------- page banners ----------------
def make_banner(name, palette, seed, motif_fn, grain=5.0, vig=0.3):
    W, H = 1920, 560
    c = new_canvas(W, H, palette, 'diag')
    rng = random.Random(seed)
    c = motif_fn(c, W, H, rng, seed)
    lay = layer(W, H); bokeh(lay, W, H, 16, ['#ffffff', '#ffe9c8'], rng, 8, 28, (10, 32)); c = comp(c, lay)
    finish(c, name, grain, vig, seed)

def b_studio():
    pal = [(0, '#131418'), (0.45, '#1f2a2e'), (0.8, '#33424a'), (1, '#c7873c')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        # acoustic foam triangles
        for iy in range(0, 4):
            for ix in range(0, 16):
                x = ix * 126 + (60 if iy % 2 else 0); y = 20 + iy * 68
                d.polygon([(x, y + 58), (x + 58, y), (x + 116, y + 58)], fill=rgba('#2a3338' if (ix + iy) % 2 else '#232c30', 150))
        c = comp(c, lay)
        # mixing console slanted
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        d.polygon([(120, 560), (520, 300), (1820, 300), (1920, 560)], fill=rgba('#15181c', 245))
        d.polygon([(120, 560), (520, 300), (1820, 300), (1820, 322), (520, 322), (160, 560)], fill=rgba('#c7873c', 190))
        # VU meters
        for i in range(4):
            mx = 600 + i * 268
            d.rounded_rectangle([mx, 110, mx + 220, 270], radius=14, fill=rgba('#0b0e12', 235), outline=rgba('#c7873c', 190), width=5)
            d.arc([mx + 26, 140, mx + 194, 250], 200, 340, fill=rgba('#f5d48a', 180), width=4)
            d.arc([mx + 58, 160, mx + 162, 236], 215, 325, fill=rgba('#ff7a59', 190), width=4)
            ang = math.radians(-60 + 55 * math.sin(i * 1.3 + 0.6) ** 2)
            cx = mx + 110; cy = 248
            d.line([(cx, cy), (cx + math.cos(ang) * 84, cy + math.sin(ang) * 84)], fill=rgba('#ffe9c8', 230), width=5)
            d.ellipse([cx - 10, cy - 10, cx + 10, cy + 10], fill=rgba('#c7873c', 240))
        # faders & knobs
        for i in range(12):
            fx = 200 + i * 143
            d.line([(fx, 360), (fx, 530)], fill=rgba('#4c5a62', 230), width=6)
            fy = 380 + 120 * (0.5 + 0.5 * math.sin(i * 1.1 + 0.4))
            d.rounded_rectangle([fx - 16, fy - 10, fx + 16, fy + 10], radius=5, fill=rgba('#e9d8b8', 235))
            d.ellipse([fx + 54, 378, fx + 86, 410], fill=rgba('#2b343a', 240), outline=rgba('#c7873c', 190), width=3)
            d.line([(fx + 70, 394), (fx + 70 + 12 * math.sin(i), 394 - 12 * math.cos(i))], fill=rgba('#ffe9c8', 220), width=3)
        c = comp(c, lay)
        # microphone silhouette right
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        mx, my = 1730, 170
        d.rounded_rectangle([mx - 40, my - 56, mx + 40, my + 46], radius=40, fill=rgba('#0b0d10', 240), outline=rgba('#c7873c', 200), width=4)
        for i in range(5):
            d.line([mx - 28, my - 36 + i * 18, mx + 28, my - 36 + i * 18], fill=rgba('#c7873c', 150), width=3)
        d.line([mx, my + 46, mx, my + 136], fill=rgba('#0b0d10', 240), width=9)
        c = comp(c, lay)
        return c
    make_banner('studio.png', pal, 201, motif)

def b_stage():
    pal = [(0, '#0d0a22'), (0.45, '#241245'), (0.8, '#5b1c5e'), (1, '#f08a4b')]
    def motif(c, W, H, rng, seed):
        c = light_beams(c, W, H, [(240, 0, 80, H, 520, H, '#ffd58a', 46), (520, 0, 320, H, 800, H, '#ff6ab0', 38), (1560, 0, 1260, H, 1740, H, '#ffd58a', 46), (1860, 0, 1540, H, 1920, H, '#7ee8ff', 34), (1040, 0, 880, H, 1180, H, '#ffffff', 26)])
        # stage platform
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        d.ellipse([380, 430, 1540, 600], fill=rgba('#1a0f33', 235), outline=rgba('#ffd58a', 170), width=6)
        d.rectangle([560, 470, 1360, 520], fill=rgba('#2a1650', 230))
        # spotlight circles
        for (sx, col) in [(620, '#ffd58a'), (960, '#ff7ad9'), (1300, '#7ee8ff')]:
            d.ellipse([sx - 110, 452, sx + 110, 488], fill=rgba(col, 80))
        c = comp(c, lay)
        # performer silhouette
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        px, py = 960, 380
        d.ellipse([px - 26, py - 118, px + 26, py - 66], fill=rgba('#0b0718', 250))
        d.rounded_rectangle([px - 34, py - 70, px + 34, py + 26], radius=18, fill=rgba('#0b0718', 250))
        d.line([px - 20, py + 20, px - 34, py + 88], fill=rgba('#0b0718', 250), width=18)
        d.line([px + 20, py + 20, px + 34, py + 88], fill=rgba('#0b0718', 250), width=18)
        d.line([px - 30, py - 48, px - 96, py - 104], fill=rgba('#0b0718', 250), width=13)
        d.line([px + 26, py - 48, px + 70, py - 96], fill=rgba('#0b0718', 250), width=11)
        d.ellipse([px + 58, py - 114, px + 80, py - 92], fill=rgba('#0b0718', 250))
        # mic stand
        d.line([px - 96, py - 112, px - 96, py + 26], fill=rgba('#0b0718', 250), width=5)
        c = comp(c, lay)
        # crowd silhouettes & hands
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for i in range(56):
            x = i * 36 + rng.uniform(-10, 10); r = rng.uniform(24, 42); y = H - rng.uniform(10, 60)
            d.ellipse([x - r, y - r, x + r, y + r], fill=rgba('#090614', 245))
            if rng.random() < 0.6:
                hx = x + rng.uniform(-18, 18); hy = y - r - rng.uniform(44, 110)
                d.line([(x, y - r * 0.7), (hx, hy)], fill=rgba('#090614', 245), width=9)
                d.ellipse([hx - 9, hy - 12, hx + 9, hy + 8], fill=rgba('#090614', 245))
                if rng.random() < 0.5:
                    d.ellipse([hx - 3, hy - 16, hx + 3, hy - 8], fill=rgba(['#ffe58a', '#ff7ad9', '#7ee8ff'][i % 3], 230))
        c = comp(c, lay)
        return c
    make_banner('stage.png', pal, 202, motif)

def b_charts():
    pal = [(0, '#0b1230'), (0.42, '#152a5e'), (0.76, '#2d5a9e'), (1, '#f2b04a')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        stars(d, W, H, 90, rng, ['#ffffff', '#ffe6a8'], ymax=H * 0.55, alpha=(70, 220))
        c = comp(c, lay)
        # podium bars + big equalizer
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        equalizer(d, 120, 200, 900, 300, 30, 7, ['#59b7ff', '#9be0ff', '#ffd27a', '#ff8a5c'], 170, 0.15)
        # podium
        d.rounded_rectangle([1120, 360, 1340, 520], radius=10, fill=rgba('#c08a2e', 235)); d.rounded_rectangle([1350, 260, 1580, 520], radius=10, fill=rgba('#ffd27a', 245)); d.rounded_rectangle([1590, 400, 1800, 520], radius=10, fill=rgba('#9aa7bd', 235))
        # trophy
        tx, ty = 1465, 150
        d.polygon([(tx - 52, ty - 40), (tx + 52, ty - 40), (tx + 34, ty + 44), (tx - 34, ty + 44)], fill=rgba('#ffe08a', 250))
        d.arc([tx - 96, ty - 44, tx - 34, ty + 30], 90, 270, fill=rgba('#ffe08a', 240), width=12); d.arc([tx + 34, ty - 44, tx + 96, ty + 30], 270, 450, fill=rgba('#ffe08a', 240), width=12)
        d.rectangle([tx - 12, ty + 44, tx + 12, ty + 82], fill=rgba('#ffe08a', 240)); d.rounded_rectangle([tx - 46, ty + 80, tx + 46, ty + 100], radius=6, fill=rgba('#c08a2e', 245))
        d.polygon([(tx, ty - 12), (tx + 9, ty + 8), (tx + 30, ty + 10), (tx + 14, ty + 24), (tx + 19, ty + 44), (tx, ty + 33), (tx - 19, ty + 44), (tx - 14, ty + 24), (tx - 30, ty + 10), (tx - 9, ty + 8)], fill=rgba('#8a5a12', 230))
        # confetti
        for _ in range(90):
            x = rng.uniform(0, W); y = rng.uniform(0, H); ww = rng.uniform(6, 18); hh = rng.uniform(3, 8)
            col = ['#ffd27a', '#ff8a5c', '#7ee8ff', '#ff7ad9', '#ffffff'][rng.randrange(5)]
            d.rectangle([x, y, x + ww, y + hh], fill=rgba(col, rng.randint(90, 210)))
        c = glow(c, lay, 8, 0.35); c = comp(c, lay)
        return c
    make_banner('charts.png', pal, 203, motif)

def b_office():
    pal = [(0, '#20130d'), (0.45, '#4a2a1b'), (0.78, '#8f5230'), (1, '#e7b066')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        # big window with city
        d.rounded_rectangle([1160, 50, 1800, 470], radius=16, fill=rgba('#2a1a2a', 190), outline=rgba('#e7b066', 200), width=8)
        d.rectangle([1476, 50, 1484, 470], fill=rgba('#e7b066', 190)); d.rectangle([1160, 256, 1800, 264], fill=rgba('#e7b066', 190))
        skyline(d, 640, 470, 230, '#3a2030', seed=9, windows=['#ffd484'], win_alpha=150, building_w=(26, 54))
        # move skyline inside window: draw via overlay clipping simplified (window drawn again frame)
        c = comp(c, lay)
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        d.rectangle([1164, 54, 1796, 466], fill=rgba('#000000', 0))
        # gold record frames on left wall
        for i, (fx, fy) in enumerate([(160, 90), (430, 120), (300, 300)]):
            d.rounded_rectangle([fx, fy, fx + 190, fy + 190], radius=8, fill=rgba('#1c110b', 235), outline=rgba('#e7b066', 220), width=7)
            d.ellipse([fx + 34, fy + 34, fx + 156, fy + 156], fill=rgba('#d9a441', 235))
            for k in range(4): d.ellipse([fx + 50 + k * 9, fy + 50 + k * 9, fx + 140 - k * 9, fy + 140 - k * 9], outline=rgba('#7a531a', 180), width=2)
            d.ellipse([fx + 82, fy + 82, fx + 108, fy + 108], fill=rgba('#c8412d', 240))
        # desk + lamp
        d.rectangle([60, 470, 1120, 560], fill=rgba('#1a0f09', 240))
        d.polygon([(900, 470), (1030, 470), (1060, 370), (1000, 360)], fill=rgba('#f2d28a', 190))
        d.rectangle([1020, 360, 1034, 470], fill=rgba('#1a0f09', 240))
        c = glow(c, lay, 12, 0.35); c = comp(c, lay)
        return c
    make_banner('office.png', pal, 204, motif)

def b_radio():
    pal = [(0, '#1e0b10'), (0.42, '#5a1a1f'), (0.76, '#b53a30'), (1, '#f2b35a')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        # radio tower with arcs
        tx, ty = 1520, 120
        d.line([(tx, ty), (tx - 78, H)], fill=rgba('#1a0a0e', 240), width=9); d.line([(tx, ty), (tx + 78, H)], fill=rgba('#1a0a0e', 240), width=9)
        for k in range(7):
            y0 = ty + (H - ty) * k / 7.0; y1 = ty + (H - ty) * (k + 1) / 7.0
            hw0 = 78 * k / 7.0; hw1 = 78 * (k + 1) / 7.0
            d.line([(tx - hw0, y0), (tx + hw1, y1)], fill=rgba('#1a0a0e', 220), width=4); d.line([(tx + hw0, y0), (tx - hw1, y1)], fill=rgba('#1a0a0e', 220), width=4)
        d.ellipse([tx - 10, ty - 10, tx + 10, ty + 10], fill=rgba('#ffe58a', 245))
        for k in range(5):
            rr = 90 + k * 78
            d.arc([tx - rr, ty - rr, tx + rr, ty + rr], 210, 330, fill=rgba('#ffe58a', 150 - k * 22), width=8)
        c = glow(c, lay, 8, 0.4); c = comp(c, lay)
        # studio microphone left
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        mx, my = 430, 230
        d.rounded_rectangle([mx - 86, my - 120, mx + 86, my + 110], radius=86, fill=rgba('#2a1116', 240), outline=rgba('#f2c883', 200), width=6)
        for i in range(7):
            d.line([mx - 62, my - 86 + i * 30, mx + 62, my - 86 + i * 30], fill=rgba('#f2c883', 110), width=5)
        d.line([mx, my + 110, mx, my + 260], fill=rgba('#2a1116', 240), width=16)
        d.arc([mx - 110, my + 170, mx + 110, my + 310], 25, 155, fill=rgba('#2a1116', 240), width=16)
        c = comp(c, lay)
        # waveform
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        for i in range(64):
            x = 720 + i * 10
            hh = 10 + 58 * abs(math.sin(i * 0.35 + 0.4)) * abs(math.cos(i * 0.13))
            d.rounded_rectangle([x, 330 - hh, x + 6, 330 + hh], radius=3, fill=rgba('#ffe58a', 150))
        c = comp(c, lay)
        return c
    make_banner('radio.png', pal, 205, motif)

def b_tour():
    pal = [(0, '#0d2130'), (0.42, '#17475c'), (0.72, '#e08a45'), (1, '#f6c978')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        # sun + highway perspective
        d.ellipse([1390, 80, 1690, 380], fill=rgba('#ffdf9a', 190))
        d.polygon([(760, H), (980, 330), (1040, 330), (1320, H)], fill=rgba('#182a36', 240))
        for i in range(6):
            y0 = 350 + i * 38; w0 = 8 + i * 26
            d.rectangle([1002, y0, 1018, y0 + 20], fill=rgba('#ffd58a', 200)); d.polygon([(960 - i * 15, y0), (1000, y0), (982, y0 + 22), (930 - i * 15, y0 + 22)], fill=rgba('#ffd58a', 80))
        # stadium oval right
        d.ellipse([1220, 300, 1880, 520], fill=rgba('#12242e', 240), outline=rgba('#ffd58a', 200), width=8)
        d.ellipse([1300, 350, 1800, 470], fill=rgba('#1e3a44', 235))
        for k in range(9):
            d.ellipse([1320 + k * 52, 322, 1336 + k * 52, 338], fill=rgba('#fff1c4', 200))
        # tour bus silhouette left
        bx, by = 170, 350
        d.rounded_rectangle([bx, by, bx + 470, by + 140], radius=18, fill=rgba('#101b22', 245))
        d.rectangle([bx + 20, by + 24, bx + 120, by + 86], fill=rgba('#ffd58a', 170)); d.rectangle([bx + 136, by + 24, bx + 444, by + 80], fill=rgba('#7fd4e8', 120))
        for wx in (bx + 96, bx + 360):
            d.ellipse([wx - 34, by + 108, wx + 34, by + 176], fill=rgba('#0a1116', 250), outline=rgba('#ffd58a', 170), width=5)
            d.ellipse([wx - 12, by + 130, wx + 12, by + 154], fill=rgba('#5c6b73', 230))
        # map pins
        for (px, py) in [(1140, 120), (1250, 210), (720, 180), (600, 90)]:
            d.ellipse([px - 16, py - 16, px + 16, py + 16], fill=rgba('#ff7a59', 240))
            d.polygon([(px - 14, py + 4), (px + 14, py + 4), (px, py + 40)], fill=rgba('#ff7a59', 240))
        c = comp(c, lay)
        return c
    make_banner('tour.png', pal, 206, motif)

def b_global():
    pal = [(0, '#071426'), (0.42, '#0f3a5a'), (0.76, '#1f7a8a'), (1, '#e8c07a')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        gx, gy, gr = 1480, 280, 220
        d.ellipse([gx - gr, gy - gr, gx + gr, gy + gr], fill=rgba('#0b2136', 170), outline=rgba('#9ff2e6', 200), width=6)
        for k in range(1, 7):
            rx = gr * abs(math.cos(k * math.pi / 14)); d.ellipse([gx - rx, gy - gr, gx + rx, gy + gr], outline=rgba('#9ff2e6', 100), width=3)
        for k in range(-3, 4):
            yy = gy + k * gr * 0.27; half = math.sqrt(max(0, gr * gr - (yy - gy) ** 2)); d.line([gx - half, yy, gx + half, yy], fill=rgba('#9ff2e6', 100), width=3)
        # network arcs left
        nodes = [(160, 150), (420, 90), (640, 240), (880, 140), (1040, 360), (560, 430), (300, 360), (820, 480)]
        for i in range(len(nodes) - 1):
            x0, y0 = nodes[i]; x1, y1 = nodes[i + 1]
            mx = (x0 + x1) / 2; my = min(y0, y1) - 110
            for tt in np.linspace(0, 1, 30):
                px = (1 - tt) ** 2 * x0 + 2 * (1 - tt) * tt * mx + tt ** 2 * x1; py = (1 - tt) ** 2 * y0 + 2 * (1 - tt) * tt * my + tt ** 2 * y1
                d.ellipse([px - 2.6, py - 2.6, px + 2.6, py + 2.6], fill=rgba('#ffe0a0', 190))
        for i, (px, py) in enumerate(nodes):
            col = ['#ffe0a0', '#7fe8ff', '#ff8a7a'][i % 3]
            d.ellipse([px - 12, py - 12, px + 12, py + 12], fill=rgba(col, 240), outline=rgba('#ffffff', 180), width=3)
        c = glow(c, lay, 10, 0.4); c = comp(c, lay)
        return c
    make_banner('global.png', pal, 207, motif)

def b_rivals():
    pal = [(0, '#120d12'), (0.42, '#2a1622'), (0.76, '#5a2030'), (1, '#e0a04a')]
    def motif(c, W, H, rng, seed):
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        # split vs skyline towers + crowns
        d.polygon([(0, H), (0, 360), (360, 300), (520, 380), (760, 250), (960, 400), (960, H)], fill=rgba('#1b1420', 200))
        d.polygon([(960, H), (960, 390), (1180, 270), (1420, 360), (1660, 240), (1920, 330), (1920, H)], fill=rgba('#231420', 210))
        # crowns on two peaks
        for (cx, cy, col, flip) in [(760, 250, '#ffd58a', 1), (1660, 240, '#ff8a7a', -1)]:
            pts = [(cx - 52, cy - 14), (cx - 52, cy - 74), (cx - 22, cy - 42), (cx, cy - 88), (cx + 22, cy - 42), (cx + 52, cy - 74), (cx + 52, cy - 14)]
            d.polygon(pts, fill=rgba(col, 240))
            for k in (-30, 0, 30):
                d.ellipse([cx + k - 5, cy - 86, cx + k + 5, cy - 76], fill=rgba('#ffffff', 220))
        # lightning duel line center
        pts = [(960, 40), (920, 160), (980, 190), (910, 320), (972, 350), (900, 520)]
        d.line(pts, fill=rgba('#ffe9b8', 220), width=10)
        c = glow(c, lay, 12, 0.55); c = comp(c, lay)
        # score bars
        lay = layer(W, H); d = ImageDraw.Draw(lay)
        equalizer(d, 80, 400, 380, 110, 10, 3, ['#ffd58a', '#ff8a7a'], 170, 0.2); equalizer(d, 1460, 400, 380, 110, 10, 4, ['#ff8a7a', '#ffd58a'], 170, 0.2)
        c = comp(c, lay)
        return c
    make_banner('rivals.png', pal, 208, motif)

if __name__ == '__main__':
    make_splash(); make_menu_bg()
    era_1950(); era_1960(); era_1970(); era_1980(); era_1990(); era_2000(); era_2010(); era_2020()
    b_studio(); b_stage(); b_charts(); b_office(); b_radio(); b_tour(); b_global(); b_rivals()
    files = sorted(os.listdir(OUT))
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in files if f.endswith('.png'))
    print('ART DONE', len(files), 'files', round(total / 1048576, 1), 'MB', flush=True)
