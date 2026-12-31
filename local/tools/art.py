#!/usr/bin/env python3
"""art.py [work folder]
Item pictures for every gear base and unique, so no item falls back to an outline. They are the game's own inventory icons (the same
ones the PoE2 wiki shows), read from RePoE's export of the game files: https://repoe-fork.github.io/poe2/
Writes local/data/item_art.json (lower-case name -> picture path; the download links to them) and, when a work folder is given, small
picture sheets plus sheets.json there for the live dashboard, which cannot load pictures from other sites; `art.py <work> --live urls.json` then
writes the uploaded sheets' addresses and the picture table into the dashboard's asc_art.js.
`art.py --currency <work folder>` does the same for the orbs, omens, essences and catalysts the crafting page names (add `urls.json`, the
uploaded currency sheets, to write them into asc_art.js after the item sheets). Run it after art.py, which starts both files afresh.
With `--new` at the end it takes only the names asc_art.js has no picture for yet, on a sheet of their own: the sheets already uploaded stay.
Run it after a patch that adds items. The sheets keep every picture at the size the game has it (31 Dec 2026): never shrink them here, a phone draws three points to a pixel. The pictures themselves are game art and are not committed to this repository."""
import json, os, sys, urllib.parse, urllib.request
SIDE = 1120   # every sheet of items and currency is this square: ITEM_SHEETS has one size for them all
SAVE = dict(quality=85, alpha_quality=90, method=6)
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SITE = 'https://repoe-fork.github.io/poe2/'
GEAR = {'Amulet', 'Belt', 'Ring', 'Body Armour', 'Boots', 'Gloves', 'Helmet', 'Shield', 'TowerShield', 'CrestShield', 'Targe', 'Buckler', 'Focus', 'Quiver',
        'Bow', 'Crossbow', 'Claw', 'Dagger', 'Flail', 'One Hand Axe', 'One Hand Mace', 'One Hand Sword', 'Sceptre', 'Spear', 'Staff', 'Two Hand Axe',
        'Two Hand Mace', 'Two Hand Sword', 'Wand', 'Warstaff', 'Talisman', 'TrapTool', 'Jewel', 'LifeFlask', 'ManaFlask', 'UtilityFlask',
        'TranscendentArm', 'TranscendentLeg', 'Transcendent Arm', 'Transcendent Leg'}

def get(p):
    q = urllib.request.Request(SITE + urllib.parse.quote(p), headers={'User-Agent': 'poe2-dashboard'})
    for i in range(3):
        try: return urllib.request.urlopen(q, timeout=60).read()
        except Exception as e:
            if getattr(e, 'code', 0) == 404: return None
            if i == 2: raise

if '--currency' in sys.argv:   # art.py --currency <work> [urls.json]
    import re
    from PIL import Image
    at = sys.argv.index('--currency'); WORK = sys.argv[at + 1]; urls = json.load(open(sys.argv[at + 2])) if len(sys.argv) > at + 2 and sys.argv[at + 2] != '--new' else None
    ix = json.load(open(os.path.join(ROOT, 'local', 'data', 'cr_index.json'), encoding='utf-8')); pr = json.load(open(os.path.join(ROOT, 'local', 'data', 'cr_prices.json'), encoding='utf-8'))['prices']
    # what the Strats page names: omens, orbs and quest pieces
    STRATS = re.findall(r"['\"]((?:Omen of|Kulemak|Tecrod|Ulaman|Amanamu|Architect|Vaal Cultivation|Core Destab|Crystallised Corr|Kamasa|Uhtred|Olroth|Medved|Void Flux|Liquid Verisium|Potent Liquid|Concentrated Liquid)[^'\",]*)['\"]", open(os.path.join(ROOT, 'dashboard', 'strats_maps.js'), encoding='utf-8').read().replace('\\u2019', '\u2019'))
    STRATS = {s.replace('\u2019', "'") for s in STRATS}
    want = {o['name'] for o in ix['operators'] + ix['omens']} | {n for n in pr if re.search(r'Catalyst$|Infuser$', n)} | {'Divine Orb', 'Vaal Orb', 'Chaos Orb', 'Exalted Orb', "Artificer's Orb", "Armourer's Scrap",
            "Blacksmith's Whetstone", *STRATS, "Arcanist's Etcher", 'Omen of Sanctification', 'Scroll of Wisdom', "Artificer's Shard",
            'Void Flux', 'Blazing Flux', 'Chilling Flux', 'Crackling Flux', "Astrid's Creativity", "Serle's Triumph"}   # what the crafting engine adds by itself (OPS in craft_engine.js)
    want |= set(json.load(open(os.path.join(ROOT, 'local', 'data', 'price_days.json'), encoding='utf-8'))['p'])   # what Strats > Prices can list (price_moves.py)
    if '--new' in sys.argv: have = json.loads(re.search(r'window\.ITEM_ART = (\{.*\});\n', open(os.path.join(ROOT, 'dashboard', 'asc_art.js'), encoding='utf-8').read()).group(1)); want = {n for n in want if n.lower().replace('\u2019', "'") not in have}
    by = {}
    for b in json.loads(get('base_items.json')).values():
        f = (b.get('visual_identity') or {}).get('dds_file', '')
        if (b['name'] in want or b['name'].startswith('Bloodvial of ')) and f.endswith('.dds') and (b['name'] not in by or b['release_state'] == 'released'): by[b['name']] = f[:-4]
    os.makedirs(os.path.join(WORK, 'png'), exist_ok=True); pics, lost = {}, sorted(want - set(by))
    def one(p):
        f = os.path.join(WORK, 'png', p.replace('/', '~') + '.png')
        if not os.path.exists(f):
            d = get(p + '.png')
            if not d: return p, None
            open(f, 'wb').write(d)
        return p, f
    with ThreadPoolExecutor(8) as ex: got = dict(ex.map(one, sorted(set(by.values()))))
    names = {n.lower().replace('\u2019', "'"): p for n, p in by.items() if got[p]}
    lost += [n for n, p in by.items() if not got[p]]
    print(len(names), 'currency names,', len(set(names.values())), 'pictures; missing:', lost)
    F = os.path.join(ROOT, 'local', 'data', 'item_art.json'); d = json.load(open(F, encoding='utf-8')); d.update(names)
    json.dump(d, open(F, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    W, H, C = SIDE, SIDE, 112; spot, sheets = {}, []
    for i, p in enumerate(sorted(set(names.values()))):
        per = (W // C) * (H // C); k = i % per
        if k == 0: sheets.append(Image.new('RGBA', (W, H)))
        im = Image.open(got[p]).convert('RGBA'); box = im.getbbox(); im = im.crop(box) if box else im; s = round(max(im.size) * 16 / 15); assert s <= C, (p, im.size)   # its own square with a thin edge, so a small picture fills its place like the rest
        x, y = (k % (W // C)) * C, (k // (W // C)) * C; sheets[-1].paste(im, (x + (s - im.width) // 2, y + (s - im.height) // 2)); spot[p] = [len(sheets) - 1, x, y, s, s]
    for i, sh in enumerate(sheets): f = os.path.join(WORK, f'currency{i}.webp'); sh.save(f, **SAVE); print(f, os.path.getsize(f) // 1024, 'KB')
    if urls:
        f = os.path.join(ROOT, 'dashboard', 'asc_art.js'); t = open(f, encoding='utf-8').read()
        S = re.search(r'window\.ITEM_SHEETS = (\{.*?\});\n', t); A = re.search(r'window\.ITEM_ART = (\{.*\});\n', t); sh, ar = json.loads(S.group(1)), json.loads(A.group(1)); assert sh['size'] == [W, H], 'the item sheets have another size: run art.py for them first'
        base = [u for u in sh['urls'] if u not in urls]; sh['urls'] = base + urls
        ar.update({n: [spot[p][0] + len(base)] + spot[p][1:] for n, p in names.items()})
        t = t.replace(A.group(0), 'window.ITEM_ART = ' + json.dumps(ar, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + ';\n').replace(S.group(0), 'window.ITEM_SHEETS = ' + json.dumps(sh, separators=(',', ':')) + ';\n')
        open(f, 'w', encoding='utf-8').write(t); print(len(t), 'characters')
    sys.exit(0)
if '--live' in sys.argv:   # art.py <work> --live <urls.json: sheet addresses in order>
    import re
    urls = json.load(open(sys.argv[3])); d = json.load(open(os.path.join(sys.argv[1], 'sheets.json')))
    f = os.path.join(ROOT, 'dashboard', 'asc_art.js'); t = open(f, encoding='utf-8').read(); t = t[:t.index('// Item art')]
    t += ('// Item art: the game\'s own icons for every gear base and unique, packed in sheets by local/tools/art.py. name -> [sheet, x, y, width, height]\n'
          'window.ITEM_SHEETS = ' + json.dumps({'size': d['size'], 'urls': urls}, separators=(',', ':')) + ';\n'
          'window.ITEM_ART = ' + json.dumps(d['names'], ensure_ascii=False, separators=(',', ':'), sort_keys=True) + ';\n')
    open(f, 'w', encoding='utf-8').write(t); print(len(t), 'characters'); sys.exit(0)

path = lambda x: x['visual_identity']['dds_file'][:-4] if (x.get('visual_identity') or {}).get('dds_file', '').endswith('.dds') else None
bases = [b for b in json.loads(get('base_items.json')).values() if b['item_class'] in GEAR and b['name'] and not b['name'].startswith('[DNT') and path(b)]
bases.sort(key=lambda b: b['release_state'] != 'released')
uniq = [u for u in json.loads(get('uniques.json')).values() if u['name'] and path(u)]
uniq.sort(key=lambda u: bool(u['is_alternate_art'] or u.get('base_version')))
names = {}
for x in uniq + bases: names.setdefault(x['name'].lower().replace('\u2019', "'").strip(), path(x))
import base64, re
for u in json.load(open(os.path.join(ROOT, 'local', 'data', 'uniq_prices.json'), encoding='utf-8')):   # sold on poe.ninja but not named in the export yet: its icon address holds the game's file name
    m = re.search(r'/image/([\w-]+)/', u.get('icon') or '')
    if m: names.setdefault(u['name'].lower().replace('\u2019', "'"), 'Art/' + json.loads(base64.urlsafe_b64decode(m[1] + '=' * (-len(m[1]) % 4)))[2]['f'])
names.pop('ring', None)   # a leftover test base: it would match every empty "Ring 1" slot
files = set(names.values())
for n, p in json.load(open(os.path.join(ROOT, 'local', 'data', 'item_art.json'), encoding='utf-8')).items():   # a name the game's files dropped: a saved item can still have it
    if p in files and not n.startswith('[dnt'): names.setdefault(n, p)
files = sorted(files)
WORK = sys.argv[1] if len(sys.argv) > 1 else None
def fetch(p):
    f = WORK and os.path.join(WORK, 'png', p.replace('/', '~') + '.png')
    if f and os.path.exists(f): return p, True
    d = get(p + '.png')
    if d and f: open(f, 'wb').write(d)
    return p, bool(d)
if WORK: os.makedirs(os.path.join(WORK, 'png'), exist_ok=True)
with ThreadPoolExecutor(8) as ex: ok = dict(ex.map(fetch, files))
lost = {n: p for n, p in names.items() if not ok[p]}
names = {n: p for n, p in names.items() if ok[p]}
print(len(names), 'names,', len(set(names.values())), 'pictures; not on the site:', len(lost), list(lost.items())[:12])
json.dump(names, open(os.path.join(ROOT, 'local', 'data', 'item_art.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)

if WORK:
    from PIL import Image
    W, H, PAD = SIDE, SIDE, 4
    pics = []
    for p in sorted(set(names.values())):
        im = Image.open(os.path.join(WORK, 'png', p.replace('/', '~') + '.png')).convert('RGBA'); box = im.getbbox()
        if box: im = im.crop(box)
        pics.append((p, im))
    pics.sort(key=lambda x: (x[0].split('/')[2], -x[1].height, x[0]))
    sheets, spot, cur, x, y, row = [], {}, None, 0, 0, 0
    for p, im in pics:
        if cur is not None and x + im.width > W: x = 0; y += row + PAD; row = 0
        if cur is None or y + im.height > H: cur = Image.new('RGBA', (W, H)); sheets.append(cur); x = y = row = 0
        cur.paste(im, (x, y)); spot[p] = [len(sheets) - 1, x, y, im.width, im.height]; x += im.width + PAD; row = max(row, im.height)
    total = 0
    for i, s in enumerate(sheets):
        f = os.path.join(WORK, f'sheet{i:02d}.webp'); s.save(f, **SAVE); total += os.path.getsize(f)
    json.dump({'size': [W, H], 'names': {n: spot[p] for n, p in names.items()}}, open(os.path.join(WORK, 'sheets.json'), 'w'), separators=(',', ':'))
    print(len(sheets), 'sheets,', total // 1024, 'KB')
