#!/usr/bin/env python3
"""frost.py: the colours of the frosted column, one tiny picture for each class and ascendancy, written into src/frost.js.
Run it after class_art.py has made a new sheet (local/art/classes.webp). Needs Pillow.
Each art is cut to its middle, blurred, brought to one strength of colour (a loud red art is held back, a grey one lifted), its brightest part
capped, and kept as 8 by 6 points: the page draws it large and soft. Because every art ends about as strong and as bright, text over it reads the
same on all of them. It prints the worst contrast of the page's text over each and stops if one is under 4.5:1."""
import base64, json, os, re, sys
from PIL import Image, ImageEnhance, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); W = 320; NX, NY = 8, 6
BASE, SHEET, OPACITY = (20, 17, 21), (18, 15, 18), .6   # the page, the sheet laid over the frost, and how much of the frost shows: as in look.css
TEXT = {'text': (241, 236, 226), 'quiet text': (192, 184, 172), 'amber': (223, 176, 103)}; ALPHA = .6
S = open(os.path.join(ROOT, 'dashboard', 'asc_art.js'), encoding='utf-8').read(); AT = json.loads(re.search(r'"at":(\{.*?\})', S).group(1))
sheet = Image.open(os.path.join(ROOT, 'local', 'art', 'classes.webp')).convert('RGB')
def frost(i):
    b = sheet.crop((i % 6 * W, i // 6 * W + 32, i % 6 * W + W, i // 6 * W + 230)).resize((960, 600), Image.BICUBIC).filter(ImageFilter.GaussianBlur(62))
    q = b.convert('HSV').resize((48, 30)).tobytes(); sat = sum(q[1::3]) / len(q[1::3]) / 255
    b = ImageEnhance.Contrast(ImageEnhance.Color(b).enhance(max(.45, min(1.9, .40 / max(sat, .05))))).enhance(1.35)
    top = sorted(b.convert('L').resize((96, 60)).tobytes()); b = ImageEnhance.Brightness(b).enhance(min(1.6, 150 / max(top[int(len(top) * .98)], 1)))
    return b.resize((NX, NY), Image.BOX)
def lum(c): return sum(k * (v / 255 / 12.92 if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), c))
def contrast(a, b): a, b = sorted((lum(a), lum(b))); return (b + .05) / (a + .05)
mix = lambda a, b, t: [x * t + y * (1 - t) for x, y in zip(a, b)]
out, worst = {}, []
for n, i in sorted(AT.items()):
    px = frost(i).tobytes(); out[n] = base64.b64encode(px).decode()
    on = [mix(SHEET, mix(px[k:k + 3], BASE, OPACITY), ALPHA) for k in range(0, len(px), 3)]
    worst.append((round(min(contrast(t, o) for t in TEXT.values() for o in on), 1), n))
print(len(out), 'arts, worst contrast', sorted(worst)[:3])
if min(worst)[0] < 4.5: sys.exit('text over the frost would be hard to read: lower OPACITY here and in look.css')
# the same on a light page: the points made pale (frPale, src/frost.js) under two thin veils (look.css). Quiet text and amber on the character's column
def pale(p): f = 226 / max(*p, 40); m = sum(p) / 3 * f; return [(m + (v * f - m) * .65) * .4 + q * .6 for v, q in zip(p, (249, 248, 250))]
day = []
for n, b in out.items():
    px = base64.b64decode(b); on = [mix((250, 249, 251), mix((249, 248, 250), pale(px[k:k + 3]), .12), .64) for k in range(0, len(px), 3)]
    day.append((round(min(contrast(t, o) for t in ((74, 69, 80), (98, 92, 104), (127, 85, 0)) for o in on), 1), n))
print('light: worst contrast', sorted(day)[:3])
if min(day)[0] < 4.5: sys.exit('text over the light frost would be hard to read: more paper in frPale, here and in src/frost.js')
p = os.path.join(ROOT, 'src', 'frost.js'); s = open(p, encoding='utf-8').read()
new = re.sub(r'const FROST = \{.*?\};', lambda m: 'const FROST = ' + json.dumps(out, separators=(',', ':')) + ';', s, count=1, flags=re.S); assert 'const FROST' in s
open(p, 'w', encoding='utf-8', newline='\n').write(new); print('src/frost.js written,', len(new), 'bytes')
