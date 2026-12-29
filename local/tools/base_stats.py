"""The raw numbers of every weapon, armour and sceptre base, for the item card's Physical Damage, Critical Hit Chance, Attacks per
Second, Reload Time, Armour, Evasion Rating, Energy Shield, Block chance and Spirit lines. Damage, speed, defences and block come
from the game files (RePoE's export); a crossbow's reload time and a sceptre's Spirit are not in that export and come from Path of
Building's base lists. Written into dashboard/live.js as BASE_STATS and BASE_REQ (packed as Name:a,b,c/Str,Dex,Int|Name:...):
a weapon is [min, max, crit in hundredths of a percent, attack time in ms, reload time in ms or 0],
an armour piece is [armour, evasion, energy shield, block chance], a sceptre is [Spirit].
BASE_REQ is the Strength, Dexterity and Intelligence the base needs, without the noughts at the end; a wand or staff has only that.
Usage: python local/tools/base_stats.py [--check] [--from DIR with base_items.json, crossbow.lua and sceptre.lua]"""
import json, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LIVE = os.path.join(ROOT, 'dashboard', 'live.js'); SITE = 'https://repoe-fork.github.io/poe2/base_items.min.json'
def fetch(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 poe-dashboard'}), timeout=120) as r: return r.read().decode('utf-8')
POB = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/dev/src/Data/Bases/'
DIR = sys.argv[sys.argv.index('--from') + 1] if '--from' in sys.argv else None
rd = lambda f, u: open(os.path.join(DIR, f), encoding='utf-8').read() if DIR else fetch(u)
game = json.loads(rd('base_items.json', SITE))
lua = lambda f, field: {m.group(1): float(m.group(2)) for m in re.finditer(r'name = "([^"]+)",(?:(?!\nitemBases)[\s\S])*?\b' + field + r' = ([\d.]+)', rd(f, POB + f))}
reload, spirit = lua('crossbow.lua', 'ReloadTimeBase'), lua('sceptre.lua', 'spirit')
num = lambda p, k: int((p[k].get('max') or 0) if isinstance(p.get(k), dict) else (p.get(k) or 0))
out, need = {}, {}
for v in game.values():
    p = v.get('properties') or {}; n = v.get('name')
    if v.get('release_state') != 'released' or not n or n in out or n.startswith('['): continue
    q = v.get('requirements') or {}; q = ','.join(str(int(q.get(k) or 0) or '') for k in ('strength', 'dexterity', 'intelligence')).rstrip(',')
    if q and v.get('domain') == 'item': need.setdefault(n, q)
    if p.get('attack_time') and p.get('physical_damage_max'): out[n] = [num(p, 'physical_damage_min'), num(p, 'physical_damage_max'), num(p, 'critical_strike_chance'), num(p, 'attack_time'), round(1000 * reload.get(n, 0))]
    elif any(p.get(k) for k in ('armour', 'evasion', 'energy_shield', 'block')): out[n] = [num(p, 'armour'), num(p, 'evasion'), num(p, 'energy_shield'), num(p, 'block')]
    elif n in spirit: out[n] = [round(spirit[n])]
if len(out) < 600 or out.get('Giant Maul') != [104, 156, 500, 1000, 0] or len(reload) < 30 or len(spirit) < 8 or not any(len(v) == 5 and v[4] for v in out.values()) or not any(len(v) == 1 for v in out.values()) or need.get('Utzaal Cuirass') != '121': sys.exit('the game data does not look right: %d bases, Giant Maul %r' % (len(out), out.get('Giant Maul')))
if any(re.search(r'[:|"\\]', n) for n in {**out, **need}): sys.exit('a base name has a character the packed list cannot hold')
# one string, not an object: the live dashboard stores the file as JSON, where every quote costs two bytes
line = ('const [BASE_STATS, BASE_REQ] = ((s) => { const a = {}, b = {}; s.split("|").forEach((x) => { const [n, v] = x.split(":"), [p, q] = v.split("/"); if (p) a[n] = p.split(",").map(Number); if (q) b[n] = q.split(",").map(Number); }); return [a, b]; })("'
        + '|'.join(n + ':' + ','.join(map(str, out.get(n, []))) + ('/' + need[n] if n in need else '') for n in sorted({**out, **need})) + '");   // local/tools/base_stats.py\n')
src = open(LIVE, encoding='utf-8').read(); m = re.search(r'^const (?:BASE_STATS|\[BASE_STATS, BASE_REQ\]) = .*\n', src, re.M)
if not m: sys.exit('dashboard/live.js has no BASE_STATS line')
if '--check' in sys.argv: sys.exit(0 if m.group(0) == line else 'BASE_STATS is out of date: run local/tools/base_stats.py')
open(LIVE, 'w', encoding='utf-8').write(src[:m.start()] + line + src[m.end():]); print(len(out), 'bases with figures,', len(need), 'with an attribute to meet,', len(line), 'bytes')
