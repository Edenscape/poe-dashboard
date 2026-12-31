#!/usr/bin/env python3
"""skill_art.py <out folder> [--live urls.json]
The game's own pictures for every skill gem, support gem, notable and keystone, the maps items the Strats page names, and every rune and soul core. Gems and items
come from RePoE's export of the game files (https://repoe-fork.github.io/poe2/), passives from Path of Building's tree data.
Writes small picture sheets (skills0.webp, ...) and skill_art.json (name -> [sheet, x, y, width, height]) to the out folder.
  the Windows app:     release.yml runs `skill_art.py local/skill_art`; build_download.py puts them in the app
  the live dashboard:  upload the sheets, then run again with --live urls.json (their addresses, in order) to write dashboard/pics_data.js
Needs: pip install pillow zstandard texture2ddecoder. The pictures are game art and are not committed to this repository."""
import io, json, os, re, struct, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SITE = 'https://repoe-fork.github.io/poe2/'; POB = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/dev/src/TreeData/'
OUT = sys.argv[1]; F = os.path.join(OUT, 'skill_art.json')
key = lambda n: n.lower().replace('\u2019', "'").strip()

if '--live' in sys.argv:
    d = json.load(open(F, encoding='utf-8')); d['urls'] = json.load(open(sys.argv[sys.argv.index('--live') + 1]))
    assert len(d['urls']) == d.pop('sheets')
    with open(os.path.join(ROOT, 'dashboard', 'pics_data.js'), 'w', encoding='utf-8') as o:
        o.write('// Pictures of gems, passives and map items, packed in sheets by local/tools/skill_art.py. name -> [sheet, x, y, width, height]\nwindow.SKILL_ART = ' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n')
    sys.exit(0)

import texture2ddecoder, zstandard
from PIL import Image
def get(u):
    q = urllib.request.Request(u, headers={'User-Agent': 'poe2-dashboard'})
    for i in range(3):
        try: return urllib.request.urlopen(q, timeout=90).read()
        except Exception as e:
            if getattr(e, 'code', 0) == 404: return None
            if i == 2: raise
os.makedirs(OUT, exist_ok=True); pic = {'gem': {}, 'node': {}, 'item': {}}

# gems: the released one when two share a name
gems = {}
for g in json.loads(get(SITE + 'skill_gems.min.json')).values():
    b = g.get('base_item') or {}; n, f = b.get('display_name') or '', g.get('icon_dds_file') or ''
    if n and f and not re.search(r'unused|DNT|\[', n, re.I) and (key(n) not in gems or b.get('release_state') == 'released'): gems[key(n)] = f.rsplit('.', 1)[0]
# what the Strats page names that the gear and currency sheets lack
want = re.compile(r'(Wombgift|Tablet|Breachstone|Splinter|Fragment|Logbook|Simulacrum|Reliquary Key|Cryptic Key|Audience with the King|Breachlord Sac)$|^Waystone \(Tier (1|6|11|15)\)$')
items = {}; bad = {n for n, f in gems.items() if not f.startswith('Art/')}   # Lineage gems: their icon is only on the gem item
for b in json.loads(get(SITE + 'base_items.min.json')).values():
    f = (b.get('visual_identity') or {}).get('dds_file', '')
    if key(b['name']) in bad and f.endswith('.dds'): gems[key(b['name'])] = f[:-4]
    if want.search(b['name']) and f.endswith('.dds') and not re.search(r'Metadata/Items/(Armours|Weapons|Gem)', f): items.setdefault(key(b['name']), f[:-4])
    if b.get('item_class') == 'SoulCore' and f.endswith('.dds'): items.setdefault(key(b['name']), f[:-4])   # runes, soul cores, idols: what sits in a socket (27 Dec 2026)
def fetch(p): d = get(SITE + urllib.parse.quote(p + '.png')); return p, d and Image.open(io.BytesIO(d)).convert('RGBA')
with ThreadPoolExecutor(12) as ex: art = dict(ex.map(fetch, sorted(set(gems.values()) | set(items.values()))))

# passives: notables and keystones, cut out of Path of Building's texture arrays
try: ver = max((d['name'] for d in json.loads(get('https://api.github.com/repos/PathOfBuildingCommunity/PathOfBuilding-PoE2/contents/src/TreeData')) if re.fullmatch(r'\d+_\d+', d['name'])), key=lambda v: [int(x) for x in v.split('_')])
except Exception: ver = '1_0'
T = json.loads(get(POB + ver + '/tree.json')); nodes = {}
for v in T['nodes'].values():
    if v.get('icon') and (v.get('isNotable') or v.get('isKeystone')): nodes.setdefault(key(v['name']), v['icon'])
    for o in (list(v['options'].values()) if isinstance(v.get('options'), dict) else []):   # a notable that differs by class
        if isinstance(o, dict) and o.get('icon') and o.get('name') and v.get('isNotable'): nodes.setdefault(key(o['name']), o['icon'])
need = set(nodes.values())
for name, at in T['ddsCoords'].items():
    if not name.startswith('skills_') or not need & set(at): continue
    d = zstandard.ZstdDecompressor().decompressobj().decompress(get(POB + ver + '/' + name))
    w, h = struct.unpack('<I', d[16:20])[0], struct.unpack('<I', d[12:16])[0]; fmt, _, _, n, _ = struct.unpack('<IIIII', d[128:148]); step = (len(d) - 148) // n
    dec = texture2ddecoder.decode_bc7 if fmt in (98, 99) else texture2ddecoder.decode_bc1
    for icon, i in at.items():
        if icon in need and icon not in art: art[icon] = Image.frombytes('RGBA', (w, h), dec(d[148 + (i - 1) * step:148 + i * step], w, h), 'raw', 'BGRA')

# every picture at the size the game has it (31 Dec 2026: at 52 pixels they were soft on a phone, which draws three points to a pixel). Each size has sheets of its own
W, H = 1120, 1120; sheets = []; spot = {}; todo = []; free = {}
for kind, names in (('gem', gems), ('node', nodes), ('item', items)):
    for p in sorted({p for p in names.values() if art.get(p)}):
        if p in spot: continue
        im = art[p]; box = im.getbbox() if kind == 'item' else None; im = im.crop(box) if box else im.copy(); im.thumbnail((128, 128), Image.LANCZOS); spot[p] = None; todo.append((kind, p, im))
for kind, p, im in todo:
    s = max(im.size); C = next(c for c in (66, 90, 112, 130) if s + 2 <= c); per = (W // C) * (H // C); at = free.get((kind, C))
    if at is None or at[1] == per: sheets.append(Image.new('RGBA', (W, H))); at = free[kind, C] = [len(sheets) - 1, 0]
    x, y = at[1] % (W // C) * C + 1, at[1] // (W // C) * C + 1; at[1] += 1; u, v = x + (s - im.width) // 2, y + (s - im.height) // 2
    if kind != 'item':   # a full square: its edge goes on one pixel, so no neighbour or gap shows at a rounded size
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)): sheets[at[0]].paste(im, (u + dx, v + dy))
    sheets[at[0]].paste(im, (u, v)); spot[p] = [at[0], x, y, s, s]
for kind, names in (('gem', gems), ('node', nodes), ('item', items)):
    pic[kind] = {n: spot[p] for n, p in sorted(names.items()) if spot.get(p)}
    print(kind, len(pic[kind]), 'names; no picture:', len(names) - len(pic[kind]), [n for n, p in names.items() if p not in spot][:8])
size = 0
for i, s in enumerate(sheets): f = os.path.join(OUT, 'skills%d.webp' % i); s.save(f, quality=85, alpha_quality=90, method=6); size += os.path.getsize(f)
json.dump(dict(pic, size=[W, H], sheets=len(sheets)), open(F, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(sheets), 'sheets,', size // 1024, 'KB;', os.path.getsize(F) // 1024, 'KB of names; passives from', ver)
