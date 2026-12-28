"""Which bases are worth crafting on: tier 1 and tier 2 of every item type, from the game files (RePoE's export, the same
levels and stats poedb shows; Craft of Exile's list lacks some bases).
Written into dashboard/craft_engine.js as BASE_TIERS.
Tier 1: the newest bases of an item type, or an older one that beats them on raw defence or physical damage per second. Tier 2: the
step below. Anything else is a low base. Jewellery, quivers, wands, sceptres and staves have no tiers: their implicit or skill decides.
Usage: python local/tools/bases.py [--check] [--from DIR with base_items.json] [--poedb] [-v]"""
import html, json, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
ENGINE = os.path.join(ROOT, 'dashboard', 'craft_engine.js'); SITE = 'https://repoe-fork.github.io/poe2/base_items.min.json'
def fetch(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 poe-dashboard'}), timeout=120) as r: return r.read().decode('utf-8')
def data(name): return json.load(open(os.path.join(ROOT, 'local', 'data', name), encoding='utf-8'))
game = json.load(open(os.path.join(sys.argv[sys.argv.index('--from') + 1], 'base_items.json'), encoding='utf-8')) if '--from' in sys.argv else json.loads(fetch(SITE))
ARMOUR = re.compile(r'^(Body_Armours|Boots|Gloves|Helmets|Shields|Bucklers|Foci)')
MARTIAL = {'Bows', 'Claws', 'Crossbows', 'Daggers', 'Flails', 'One_Hand_Axes', 'One_Hand_Maces', 'One_Hand_Swords', 'Quarterstaves', 'Spears', 'Talismans', 'Traps', 'Two_Hand_Axes', 'Two_Hand_Maces', 'Two_Hand_Swords'}
plain = lambda n: re.sub(r'^(Runeforged|Runemastered) ', '', n)
by, group = {}, {}
num = lambda p, k: (p[k].get('max') or 0) if isinstance(p.get(k), dict) else (p.get(k) or 0)
for v in game.values():
    if v.get('release_state') == 'released': by.setdefault(v['name'], (v['drop_level'], v.get('properties') or {}))
def power(p):
    if p.get('physical_damage_max'): return (p['physical_damage_min'] + p['physical_damage_max']) / 2 * 1000 / p['attack_time']
    return num(p, 'armour') + num(p, 'evasion') + 3 * num(p, 'energy_shield')
for b in data('cr_index.json')['bases']:
    if b['n'] in by and b['n'] == plain(b['n']): group.setdefault(b['s'], {})[b['n']] = (by[b['n']][0], power(by[b['n']][1]))
tiers = {}
for s, G in sorted(group.items()):
    if not (ARMOUR.match(s) or s in MARTIAL) or len(G) < 2: continue
    G = {n: x for n, x in G.items() if x[0] <= 80}   # a level 90 base is a one-off, not something that drops
    steps = sorted({x[0] for x in G.values()}, reverse=True); top = steps[0]
    one = {n for n, x in G.items() if x[0] >= top - 2}; best = max(G[n][1] for n in one)
    two = {n for n, x in G.items() if n not in one and (x[0] >= top - 7 or len(steps) > 1 and x[0] == steps[1] and x[0] >= 45)}
    for n, x in G.items():   # an older base with better raw numbers is still the one to craft on
        if n in one or x[0] < 40: continue
        if best and x[1] > best * 1.02: one.add(n); two.discard(n)
        elif best and x[1] >= best * 0.995: two.add(n)
    order = lambda L: '|'.join(sorted(L, key=lambda n: (-G[n][0], -G[n][1], n)))
    tiers[s] = [order(one), order(two)]
if len(tiers) < 35: sys.exit('the game data does not look right: only %d item types' % len(tiers))
line = '  const BASE_TIERS = ' + json.dumps(tiers, ensure_ascii=False, separators=(',', ':')) + ';   // local/tools/bases.py\n'
s = open(ENGINE, encoding='utf-8').read(); m = re.search(r'  const BASE_TIERS = .*\n', s)
if not m: sys.exit('no BASE_TIERS line in craft_engine.js')
if '--check' in sys.argv: print('OK' if m.group(0) == line else 'the bases changed: run local/tools/bases.py'); sys.exit()
open(ENGINE, 'w', encoding='utf-8', newline='\n').write(s[:m.start()] + line + s[m.end():])
print('%d item types ranked, %d bytes' % (len(tiers), len(line)))
if '-v' in sys.argv:
    for k, t in tiers.items(): print(k, '| 1:', t[0], '| 2:', t[1])
if '--poedb' in sys.argv:   # the same levels on poedb?
    PAGE = lambda s: {'Shields_str': 'Shields', 'Shields_str_dex': 'Shields', 'Shields_str_int': 'Shields'}.get(s) or re.sub(r'_(str|dex|int).*', '', s)
    seen, bad, ok = {}, [], 0
    for s, t in tiers.items():
        u = PAGE(s)
        if u not in seen: seen[u] = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', fetch('https://poe2db.tw/us/' + u))))
        for n in '|'.join(t).split('|'):
            L = re.findall(re.escape(n) + r' (?:(?!Requires).){0,260}?Requires\s*: Level (\d+)', seen[u]) if n else []
            if not n: continue
            if str(by[n][0]) in L: ok += 1
            else: bad.append((n, by[n][0], L[:2]))
    print('poedb: %d bases at the same level, %d not: %s' % (ok, len(bad), bad[:12]))
