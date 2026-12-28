#!/usr/bin/env python3
"""worn.py [--check]
What top players really wear: writes WORN in dashboard/craft_data.js, the share of rare items of each kind that carry each mod, from the
characters in poe2brain's published build index (the top ten of every ascendancy on poe.ninja, as Path of Building codes; no page is scraped).
The crafting advisor blends it into its own wanted scores (DEMAND). The current league is used alone once it has 100 builds. Until
then the last one fills in, counting for less with every new build: together they always weigh as much as 100. Only mods seen on 5% of a kind and in 3 ascendancies are kept, and only kinds with 60 rare items (belts, shields and quivers are
mostly uniques at the top, so those keep the written scores). The release build runs this. --check only prints. --prices puts it in
local/data/cr_prices.json instead: the nightly job does, so the app gets it with the prices, without a new version.
Early in a league the index has next to nothing for it (27 Dec 2026: 2 builds, 16 days in). local/data/worn_counts.json then stands in
for this league's builds: the same counts, read from the league's top characters by local/tools/read_worn.js in a browser, about 20
characters a visit (the site allows no more). Each of them counts in full and last league's builds fill in up to a weight of 100, as
above. The index takes over again once it has 100 builds of the league itself.
--add <file> adds one visit's counts (what read_worn.js returned) to worn_counts.json and stops.
Each build counts by how many play its ascendancy (worn_weight.py): its share of players over its share of the builds read. The shares
are "play" in worn_counts.json (the percentages on poe.ninja's builds page) or "found" (the exact counts, once a read has all 27).
A read keeps its counts per ascendancy ("by"), so the weights are exact. The first read (27 Dec 2026) only kept which ascendancies wore
a mod, so its counts are spread evenly over those (head "by": "play-est"). A new read that starts at [0, 0] is kept apart ("redo") and
takes over when it has every ascendancy."""
import base64, collections, gzip, html, json, os, re, sys, urllib.request, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import worn_weight as WW
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); APP = os.path.join(ROOT, 'dashboard', 'craft_data.js')
REL = 'https://github.com/lifan-builds/poe2brain/releases/download/build-index/'; POB = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/dev/src/Data/Bases/'
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'poe2-dashboard'}), timeout=90).read()
man = json.loads(get(REL + 'manifest.json')); man['default_league'] = json.load(open(os.path.join(ROOT, 'local', 'data', 'cr_prices.json'), encoding='utf-8'))['league']   # the one place the league is named (prices.py): the index can be days behind a new one
builds, leagues, cur = [], [], 0
for s in sorted((s for s in man['slices'] if s['mode'] == 'sc_trade'), key=lambda s: s['league'] != man['default_league']):
    if len(builds) >= 100: break
    b = [dict(x, now=s['league'] == man['default_league']) for x in json.loads(gzip.decompress(get(REL + s['asset'])))['builds'] if x.get('pob_code')]; builds += b
    if s['league'] == man['default_league']: cur += len(b)
    if b: leagues.append('%s (%d)' % (s['league'], len(b)))
def dec(c): c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
ASC27 = sorted({k.split('|')[0].strip() for k in json.load(open(os.path.join(ROOT, 'local', 'data', 'top_builds.json'), encoding='utf-8'))['builds'] if '|' in k})   # as in read_worn.js
COUNTS = None; CP = os.environ.get('WORN_COUNTS') or os.path.join(ROOT, 'local', 'data', 'worn_counts.json')   # WORN_COUNTS: another file, for local/tools/test_worn.js
try: have = json.load(open(CP, encoding='utf-8'))
except (OSError, ValueError): have = None
if '--add' in sys.argv:
    raw = open(sys.argv[sys.argv.index('--add') + 1], encoding='utf-8').read().strip().split('\n')
    if len(raw) == 1: v = json.loads(raw[0])
    else:   # __W.text: a line of JSON (league, at, builds, start, next; a read per ascendancy also v: 2, per, nb, found, play), then "#kind|items" and "mod|count|ascendancy bits" lines (v 2: "#kind|a:n,a:n" and "mod|a:n,a:n", a the ascendancy's index): shorter to carry out of the page
        v = dict(json.loads(raw[0]), asc=(have or {}).get('asc') or ASC27, count={}, share={}); k = None; two = v.get('v') == 2
        if two: v['by'] = {'nb': {str(a): n for a, n in v.pop('nb').items()}, 'count': {}, 'share': {}}
        pairs = lambda s: {a: int(n) for a, n in (x.split(':') for x in s.split(','))}
        for l in raw[1:]:
            if two:
                key, d = l.lstrip('#').rsplit('|', 1); d = pairs(d); tot = sum(d.values())
                if l.startswith('#'): k = key; v['count'][k] = tot; v['share'][k] = {}; v['by']['count'][k] = d; v['by']['share'][k] = {}
                else: v['share'][k][key] = [tot, sum(1 << int(a) for a in d)]; v['by']['share'][k][key] = d
                continue
            f = l.rsplit('|', 2) if not l.startswith('#') else l[1:].rsplit('|', 1)
            if l.startswith('#'): k = f[0]; v['count'][k] = int(f[1]); v['share'][k] = {}
            else: v['share'][k][f[0]] = [int(f[1]), int(f[2])]
    if v.get('league') != man['default_league'] or not v.get('builds'): sys.exit('that visit is not for %s, or read nothing' % man['default_league'])
    blank = lambda: {'league': v['league'], 'asc': v['asc'], 'builds': 0, 'visits': 0, 'next': [0, 0], 'count': {}, 'share': {}, **({'by': {'nb': {}, 'count': {}, 'share': {}}, 'per': v.get('per'), 'found': {}} if 'by' in v else {})}
    if not have or have.get('league') != v['league']: have = blank()
    T = have   # where this visit goes: the saved counts, or a new read beside them until it is whole
    if v['start'] == [0, 0] and have['builds'] and 'redo' not in have and (have['next'][0] >= len(have['asc']) or ('by' in v) != ('by' in have)): have['redo'] = blank()
    if 'redo' in have: T = have['redo']
    if T['asc'] != v['asc'] or T['next'] != v['start'] or ('by' in v) != ('by' in T) or (T['builds'] and T.get('per') != v.get('per')): sys.exit('that visit does not carry on from where the saved counts stop (%s%s)' % (T['next'], ', PER %s' % json.dumps(T['per']) if T.get('per') else ''))
    for k, n in v['count'].items():
        T['count'][k] = T['count'].get(k, 0) + n; S = T['share'].setdefault(k, {})
        for m, (c, mask) in v['share'].get(k, {}).items(): o = S.get(m, [0, 0]); S[m] = [o[0] + c, o[1] | mask]
    if 'by' in v:   # the same counts, per ascendancy (its index as text)
        Y, y = T['by'], v['by']
        for a, n in y['nb'].items(): Y['nb'][a] = Y['nb'].get(a, 0) + n
        for k, d in y['count'].items():
            for a, n in d.items(): Y['count'].setdefault(k, {})[a] = Y['count'].get(k, {}).get(a, 0) + n
        for k, d in y['share'].items():
            for m, e in d.items():
                for a, n in e.items(): Y['share'].setdefault(k, {}).setdefault(m, {})[a] = Y['share'].get(k, {}).get(m, {}).get(a, 0) + n
        T['found'].update(v.get('found') or {})
        if v.get('play'): T['play'] = v['play']; T['play_at'] = v['at']
    T.update(builds=T['builds'] + v['builds'], visits=T['visits'] + 1, next=v['next'], at=v['at'])
    if T is not have and T['next'][0] >= len(T['asc']): have = T; print('the new read is whole: it replaces the saved counts')
    json.dump(have, open(CP, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('worn_counts.json:', T['builds'], 'builds in', T['visits'], 'visits%s; next visit: START = %s%s' % (' of a new read (the saved counts stay in use until it is whole)' if T is not have else '', json.dumps(T['next']), ', PER = %s' % json.dumps(T['per']) if T.get('per') else '')); sys.exit(0)
if have and have.get('league') == man['default_league'] and have.get('builds', 0) > cur and cur < 100: COUNTS = have
TYPE = {}
for f in ('axe', 'bow', 'claw', 'crossbow', 'dagger', 'flail', 'focus', 'mace', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'wand', 'buckler', 'quiver'):
    for n, t in re.findall(r'name = "([^"]+)",\s*type = "([^"]+)"', get(POB + f + '.lua').decode()): TYPE[n] = t
KIND = {'Ring': 'ring', 'Amulet': 'amulet', 'Belt': 'belt', 'Gloves': 'gloves', 'Boots': 'boots', 'Helmet': 'helmet', 'Body Armour': 'body', 'Jewel': 'jewel'}
WK = {'Focus': 'caster', 'Wand': 'caster', 'Sceptre': 'caster', 'Staff': 'caster', 'Quiver': 'quiver', 'Buckler': 'shield'}
norm = lambda l: re.sub(r'\s+', ' ', re.sub(r'[()\d.+%-]+', ' ', re.sub(r'\{[^}]*\}', '', l).lower())).strip()   # as wantTxt in craft_app.js
old = max(0, 100 - cur) / max(1, len(builds) - cur)   # what a build from last league counts for
PLAY = WW.share(have.get('play'), have.get('found'), have['asc']) if have and have.get('league') == man['default_league'] else None   # players of each ascendancy
if PLAY is not None and set(ASC27) - set(PLAY): sys.exit('no share of players for %s' % ', '.join(sorted(set(ASC27) - set(PLAY))))
BY = 'play' if PLAY else 'each'   # how builds are weighed: by players, by players with the first read's counts spread (play-est), or all the same
count, eff, sq, share, asc = collections.Counter(), collections.Counter(), collections.Counter(), collections.defaultdict(collections.Counter), collections.defaultdict(set)
if COUNTS:   # this league's builds, read from the league itself: each counts in full. The index's few builds of it are left out (they may be the same characters)
    builds = [b for b in builds if not b['now']]; cur = COUNTS['builds']; old = max(0, 100 - cur) / max(1, len(builds))
    leagues = ['%s (%d)' % (COUNTS['league'], cur)] + [l for l in leagues if not l.startswith(COUNTS['league'] + ' (')]; man['updated_at'] = COUNTS['at']
    A = COUNTS['asc']; Y = COUNTS.get('by'); R = WW.rel(PLAY, {a: int(Y['nb'].get(str(i), 0)) for i, a in enumerate(A)} if Y else {a: 1 for a in A}); R = [R[a] for a in A]
    if PLAY and not Y: BY = 'play-est'
    for k0, n in COUNTS['count'].items():   # a weapon comes by its base name ("w:Attuned Wand"): its kind is worked out here
        k = (WK.get(TYPE[k0[2:]], 'attack') if k0[2:] in TYPE else None) if k0.startswith('w:') else k0
        if not k: continue
        count[k] += n
        if Y:   # counted per ascendancy: exact
            for a, c in Y['count'].get(k0, {}).items(): eff[k] += R[int(a)] * c; sq[k] += R[int(a)] ** 2 * c
            for m, e in Y['share'].get(k0, {}).items():
                for a, c in e.items(): share[k][m] += R[int(a)] * c; asc[k, m].add(A[int(a)])
            continue
        bits = lambda mask: [i for i in range(len(A)) if mask >> i & 1]; U = 0   # the first read: only which ascendancies wore a mod is known
        for c, mask in COUNTS['share'].get(k0, {}).values(): U |= mask
        wear = bits(U) or list(range(len(A))); e = WW.masked(n, wear, R)   # the items, taken as even over the ascendancies that wear this kind (a weapon comes per base)
        eff[k] += e; sq[k] += n * sum(R[i] ** 2 for i in wear) / len(wear)
        for m, (c, mask) in COUNTS['share'].get(k0, {}).items(): share[k][m] += min(e, WW.masked(c, bits(mask), R)); asc[k, m] |= {A[i] for i in bits(mask)}
RI = {f: WW.rel(PLAY, collections.Counter(b['ascendancy_name'] for b in builds if b['now'] == f)) for f in (True, False)}   # the index reads ten of each
for b in builds:
    w = (1 if b['now'] else min(1, old)) * RI[b['now']].get(b['ascendancy_name'], 1); x = dec(b['pob_code']); items = {i: html.unescape(t) for i, t in re.findall(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}; worn = []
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
        count[k] += 1; eff[k] += w; sq[k] += w * w
        for m in mods: share[k][m] += w; asc[k, m].add(b['ascendancy_name'])
for k in share:   # the three elements are worth the same: one build's gap is another's cap
    for a in ('to %s resistance', 'adds to %s damage', 'adds to %s damage to attacks', 'adds to %s damage to spells', 'gain of damage as extra %s damage', 'increased %s damage'):
        n = [a % e for e in ('fire', 'cold', 'lightning')]; m = sum(share[k][x] for x in n) / 3
        for x in n:
            if m: share[k][x] = m; asc[k, x] |= set().union(*(asc[k, y] for y in n))
out = {k: {m: round(100 * c / eff[k]) for m, c in share[k].most_common() if c >= .05 * eff[k] and len(asc[k, m]) >= 3} for k in sorted(count) if count[k] >= 60 and eff[k] > 0}
head = {'from': ' and '.join(leagues), 'builds': len(builds) + (cur if COUNTS else 0), 'cur': cur, 'at': man['updated_at'][:10], 'n': {k: count[k] for k in out}, 'eff': {k: round(eff[k] ** 2 / sq[k]) for k in out}, 'by': BY}   # eff: how many equal items this is worth as evidence
line = '    const WORN = ' + json.dumps({**head, 'share': out}, ensure_ascii=False, separators=(',', ':')) + ';'
print(head, sum(map(len, out.values())), 'mods', len(line), 'bytes')
if '--dump' in sys.argv: print('DUMP ' + json.dumps({**head, 'share': {k: {m: round(100 * c / eff[k], 1) for m, c in share[k].items()} for k in sorted(count) if eff[k] > 0}}))   # every kind and mod, before the cuts: for the test
if '--check' in sys.argv: sys.exit(0)
if head['builds'] < 100 or len(out) < 6: sys.exit('too few builds: kept the committed copy')
if '--prices' in sys.argv:
    p = os.path.join(ROOT, 'local', 'data', 'cr_prices.json'); d = json.load(open(p, encoding='utf-8')); d['worn'] = {**head, 'share': out}
    json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); sys.exit(0)
t = open(APP, encoding='utf-8').read(); new, n = re.subn(r'^    const WORN = .*$', lambda m: line, t, flags=re.M)
if n != 1: sys.exit('no WORN line in craft_data.js')
open(APP, 'w', encoding='utf-8').write(new)
