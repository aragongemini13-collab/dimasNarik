#!/usr/bin/env python3
"""Dimas Narik thumbnail / cover (1080x1920) from a clean video frame.

usage:
  python3 tools/make_thumb.py --bg stills/cover_bg.png --ep 03 \
      --title "LAGU NINA BOBO|YANG MENYELAMATKAN|SATU PULAU" --hl 3 \
      --sub "Simeulue, Tsunami 2004" --out out/thumb.png
--title lines are split by "|"; --hl is the 1-based line drawn in gold (0 = none).
Fonts are taken from ../fonts (DM Serif Display, Archivo Black) next to the project.
"""
import argparse, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = [os.path.join(HERE, '..', '..', 'fonts'), os.path.join(HERE, '..', 'fonts'), '/usr/share/fonts/truetype/dejavu']
def font(name, size):
    for d in FONTS:
        p = os.path.join(d, name)
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', size)
KERTAS, TINTA, LAVA, LAUT, EMAS = '#F6ECD6', '#351F22', '#E0533D', '#2F5D62', '#E0B04A'

ap = argparse.ArgumentParser()
ap.add_argument('--bg', required=True); ap.add_argument('--ep', required=True)
ap.add_argument('--title', required=True); ap.add_argument('--hl', type=int, default=0)
ap.add_argument('--sub', default=''); ap.add_argument('--out', default='out/thumb.png')
ap.add_argument('--pos', default='low', choices=['low', 'high'], help='headline position')
a = ap.parse_args()

W, H = 1080, 1920
bg = Image.open(a.bg).convert('RGB')
s = max(W / bg.width, H / bg.height); bg = bg.resize((round(bg.width * s), round(bg.height * s)), Image.LANCZOS)
bg = bg.crop(((bg.width - W) // 2, (bg.height - H) // 2, (bg.width - W) // 2 + W, (bg.height - H) // 2 + H))
img = bg.copy()
# dark gradients top + behind the headline
shade = Image.new('L', (W, H), 0); sd = ImageDraw.Draw(shade)
for y in range(H):
    top = max(0, 1 - y / 420) * 150
    band = 0
    if a.pos == 'low': band = max(0, (y - 980) / 520) * 200 if y > 980 else 0
    else: band = max(0, 1 - abs(y - 640) / 520) * 170
    sd.line([(0, y), (W, y)], fill=int(min(215, top + band)))
img = Image.composite(Image.new('RGB', (W, H), '#140e10'), img, shade)
d = ImageDraw.Draw(img)

# brand pill
f_pill = font('ArchivoBlack-Regular.ttf', 40)
txt = f'DIMAS NARIK  ·  #{a.ep}'
tw = d.textlength(txt, font=f_pill); px, py = (W - tw) / 2 - 34, 96
d.rounded_rectangle([px, py, px + tw + 68, py + 82], radius=41, fill=TINTA, outline=EMAS, width=5)
d.text((px + 34, py + 16), txt, font=f_pill, fill=KERTAS)

# headline
lines = [l.strip().upper() for l in a.title.split('|') if l.strip()]
maxw = 960
sizes = []
for l in lines:
    sz = 150
    while sz > 60 and d.textlength(l, font=font('ArchivoBlack-Regular.ttf', sz)) > maxw: sz -= 4
    sizes.append(sz)
total = sum(int(sz * 1.12) for sz in sizes)
y = (1700 - total - (110 if a.sub else 0)) if a.pos == 'low' else 300
for i, (l, sz) in enumerate(zip(lines, sizes)):
    f = font('ArchivoBlack-Regular.ttf', sz)
    lw = d.textlength(l, font=f); x = (W - lw) / 2
    col = EMAS if a.hl == i + 1 else '#FFFFFF'
    # drop shadow + thick ink stroke
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).text((x + 8, y + 12), l, font=f, fill=(0, 0, 0, 150), stroke_width=14, stroke_fill=(0, 0, 0, 150))
    img.paste(sh.filter(ImageFilter.GaussianBlur(6)), (0, 0), sh.filter(ImageFilter.GaussianBlur(6)))
    d = ImageDraw.Draw(img)
    d.text((x, y), l, font=f, fill=col, stroke_width=max(8, sz // 11), stroke_fill=TINTA)
    y += int(sz * 1.12)
if a.sub:
    f = font('DMSerifDisplay-Regular.ttf', 64); lw = d.textlength(a.sub, font=f)
    d.rounded_rectangle([(W - lw) / 2 - 30, y + 18, (W + lw) / 2 + 30, y + 112], radius=16, fill=LAVA)
    d.text(((W - lw) / 2, y + 22), a.sub, font=f, fill=KERTAS)

# handle at the bottom
f = font('ArchivoBlack-Regular.ttf', 34); h = '@dimasnarik'; lw = d.textlength(h, font=f)
d.ellipse([(W - lw) / 2 - 70, 1808, (W - lw) / 2 - 22, 1856], fill=EMAS, outline=KERTAS, width=4)
d.text(((W - lw) / 2 - 6, 1812), h, font=f, fill=KERTAS, stroke_width=3, stroke_fill=TINTA)
os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
img.save(a.out, quality=92)
img.convert('RGB').resize((540, 960), Image.LANCZOS).save(os.path.splitext(a.out)[0] + '_preview.jpg', quality=85)
print('thumbnail:', a.out)
