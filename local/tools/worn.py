#!/usr/bin/env python3
"""worn.py [--check]
What top players really wear: writes WORN in dashboard/craft_data.js, the share of rare items of each kind that carry each mod, from the
characters in poe2brain's published build index (the top ten of every ascendancy on poe.ninja, as Path of Building codes; no page is scraped).
The crafting advisor blends it into its own wanted scores (DEMAND). The current league is used alone once it has 100 builds, else with the
last one. Only mods seen on 5% of a kind and in 3 ascendancies are kept, and only kinds with 60 rare items (belts, shields and quivers are
mostly uniques at the top, so those keep the written scores). The release build runs this. --check only prints."""
import base64, collections, gzip, html, json, os, re, sys, urllib.request, zlib
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); APP = os.path.join(ROOT, 'dashboard', 'craft_data.js')
REL = 'https://github.com/lifan-builds/poe2brain/releases/download/build-index/'; POB = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/dev/src/Data/Bases/'
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'poe2-dashboard'}), timeout=90).read()
man = json.loads(get(REL + 'manifest.json')); builds, leagues, cur = [], [], 0
for s in sorted((s for s in man['slices'] if s['mode'] == 'sc_trade'), key=lambda s: s['league'] != man['default_league']):
    if len(builds) >= 100: break
    b = [x for x in json.loads(gzip.decompress(get(REL + s['asset'])))['builds'] if x.get('pob_code')]; builds += b
    if s['league'] == man['default_league']: cur += len(b)
    if b: leagues.append('%s (%d)' % (s['league'], len(b)))
def dec(c): c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
TYPE = {}
for f in ('axe', 'bow', 'claw', 'crossbow', 'dagger', 'flail', 'focus', 'mace', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'wand', 'buckler', 'quiver'):
    for n, t in re.findall(r'name = "([^"]+)",\s*type = "([^"]+)"', get(POB + f + '.lua').decode()): TYPE[n] = t
KIND = {'Ring': 'ring', 'Amulet': 'amulet', 'Belt': 'belt', 'Gloves': 'gloves', 'Boots': 'boots', 'Helmet': 'helmet', 'Body Armour': 'body', 'Jewel': 'jewel'}
WK = {'Focus': 'caster', 'Wand': 'caster', 'Sceptre': 'caster', 'Staff': 'caster', 'Quiver': 'quiver', 'Buckler': 'shield'}
norm = lambda l: re.sub(r'\s+', ' ', re.sub(r'[()\d.+%-]+', ' ', re.sub(r'\{[^}]*\}', '', l).lower())).strip()   # as wantTxt in craft_app.js
count, share, asc = collections.Counter(), collections.defaultdict(collections.Counter), collections.defaultdict(set)
for b in builds:
    x = dec(b['pob_code']); items = {i: html.unescape(t) for i, t in re.findall(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}; worn = []
    act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); s = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % (act[1] if act else 1), x, re.S)
    for t in re.findall(r'<Slot [^>]*>', s[1] if s else ''):
        n, i = re.search(r'name="([^"]*)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in items: worn.append((html.unescape(n[1]), items[i[1]]))
    sp = re.search(r'<Tree [^>]*activeSpec="(\d+)"', x); specs = re.findall(r'<Spec [^>]*>.*?</Spec>', x, re.S)
    if specs: worn += [('Jewel', items[i]) for i in re.findall(r'<Socket [^>]*itemId="(\d+)"', specs[int(sp[1]) - 1] if sp else specs[0]) if i in items]
    for slot, text in worn:
        L = [l.strip() for l in text.split('\n') if l.strip() and not l.strip().startswith('<')]
        r = next((i for i, l in enumerate(L) if l == 'Rarity: RARE'), None); im = next((i for i, l in enumerate(L) if l.startswith('Implicits:')), None)
        if r is None or im is None: continue
        k = KIND.get(re.sub(r' \d$', '', slot))
        if not k:
            t = TYPE.get(L[r + 2]) if slot in ('Weapon 1', 'Weapon 2') else None
            if not t: continue
            k = WK.get(t, 'attack')
        mods = {norm(l) for l in L[im + 1 + int(L[im].split(':')[1]):] if not re.match(r'(Corrupted|Twice Corrupted|Sanctified|Mirrored|Grants Skill|Fractured)', l) and '{rune}' not in l and '{enchant}' not in l}
        count[k] += 1
        for m in mods: share[k][m] += 1; asc[k, m].add(b['ascendancy_name'])
for k in share:   # the three elements are worth the same: one build's gap is another's cap
    for a in ('to %s resistance', 'adds to %s damage', 'adds to %s damage to attacks', 'adds to %s damage to spells', 'gain of damage as extra %s damage', 'increased %s damage'):
        n = [a % e for e in ('fire', 'cold', 'lightning')]; m = round(sum(share[k][x] for x in n) / 3)
        for x in n:
            if m: share[k][x] = m; asc[k, x] |= set().union(*(asc[k, y] for y in n))
out = {k: {m: round(100 * c / count[k]) for m, c in share[k].most_common() if c >= .05 * count[k] and len(asc[k, m]) >= 3} for k in sorted(count) if count[k] >= 60}
head = {'from': ' and '.join(leagues), 'builds': len(builds), 'cur': cur, 'at': man['updated_at'][:10], 'n': {k: count[k] for k in out}}
line = '    const WORN = ' + json.dumps({**head, 'share': out}, ensure_ascii=False, separators=(',', ':')) + ';'
print(head, sum(map(len, out.values())), 'mods', len(line), 'bytes')
if '--check' in sys.argv: sys.exit(0)
if len(builds) < 100 or len(out) < 6: sys.exit('too few builds: kept the committed copy')
t = open(APP, encoding='utf-8').read(); new, n = re.subn(r'^    const WORN = .*$', lambda m: line, t, flags=re.M)
if n != 1: sys.exit('no WORN line in craft_data.js')
open(APP, 'w', encoding='utf-8').write(new)
