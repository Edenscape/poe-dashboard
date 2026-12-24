#!/usr/bin/env python3
"""class_art.py <PathOfBuilding-PoE2/src/TreeData/<version>> <out folder>
The class and ascendancy pictures, cut square from the round 1500 pixel art in Path of Building's tree data, on one sheet (classes.webp),
plus classes.json {cols, rows, at: {name: place}}. Copy classes.webp to local/art/, upload it to the live dashboard, and put its address and
classes.json into window.ASC_SHEET in dashboard/asc_art.js. Needs: pip install pillow zstandard texture2ddecoder."""
import json, os, struct, sys
import texture2ddecoder, zstandard
from PIL import Image
D, OUT = sys.argv[1:3]; T = json.load(open(os.path.join(D, 'tree.json'), encoding='utf-8')); f = 'ascendancy-background_1500_1500_BC7.dds.zst'; ix = T['ddsCoords'][f]
raw = zstandard.ZstdDecompressor().decompressobj().decompress(open(os.path.join(D, f), 'rb').read()); h, w = struct.unpack('<II', raw[12:20]); mips = struct.unpack('<I', raw[28:32])[0]
lv = lambda a, b: ((a + 3) // 4) * ((b + 3) // 4) * 16
tot, a, b = 0, w, h
for _ in range(max(1, mips)): tot += lv(a, b); a, b = max(1, a // 2), max(1, b // 2)
names = {}
for c in (T['classes'] if isinstance(T['classes'], list) else T['classes'].values()):
    names[c['name'].lower()] = c['background']['image']
    for x in c['ascendancies']: names[x['name'].lower()] = x['background']['image']
N, cols = 320, 6; K = sorted({v for v in names.values() if v in ix}); rows = -(-len(K) // cols); sheet = Image.new('RGB', (cols * N, rows * N)); at = {}
for i, k in enumerate(K):
    im = Image.frombytes('RGBA', (w, h), texture2ddecoder.decode_bc7(raw[148 + tot * (ix[k] - 1):][:lv(w, h)], w, h), 'raw', 'BGRA')
    bx = im.getchannel('A').point(lambda v: 255 if v > 200 else 0).getbbox(); cx, cy = (bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2; r = min(bx[2] - bx[0], bx[3] - bx[1]) / 2 * 0.70
    q = Image.new('RGBA', im.size, (8, 9, 11, 255)); q.alpha_composite(im)
    sheet.paste(q.crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r))).convert('RGB').resize((N, N), Image.LANCZOS), ((i % cols) * N, (i // cols) * N)); at[k] = i
sheet.save(os.path.join(OUT, 'classes.webp'), quality=82, method=6)
json.dump({'cols': cols, 'rows': rows, 'at': {k: at[v] for k, v in names.items() if v in at}}, open(os.path.join(OUT, 'classes.json'), 'w'))
