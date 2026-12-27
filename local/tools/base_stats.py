"""The raw numbers of every weapon and armour base, from the game files (RePoE's export), for the item card's
Physical Damage, Critical Hit Chance, Attacks per Second, Armour, Evasion Rating and Energy Shield lines.
Written into dashboard/live.js as BASE_STATS (packed as Name:a,b,c|Name:...): a weapon is [min, max, crit in hundredths of a percent, attack time in ms],
an armour piece is [armour, evasion, energy shield].
Usage: python local/tools/base_stats.py [--check] [--from DIR with base_items.json]"""
import json, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LIVE = os.path.join(ROOT, 'dashboard', 'live.js'); SITE = 'https://repoe-fork.github.io/poe2/base_items.min.json'
def fetch(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 poe-dashboard'}), timeout=120) as r: return r.read().decode('utf-8')
game = json.load(open(os.path.join(sys.argv[sys.argv.index('--from') + 1], 'base_items.json'), encoding='utf-8')) if '--from' in sys.argv else json.loads(fetch(SITE))
num = lambda p, k: int((p[k].get('max') or 0) if isinstance(p.get(k), dict) else (p.get(k) or 0))
out = {}
for v in game.values():
    p = v.get('properties') or {}; n = v.get('name')
    if v.get('release_state') != 'released' or not n or n in out or n.startswith('['): continue
    if p.get('attack_time') and p.get('physical_damage_max'): out[n] = [num(p, 'physical_damage_min'), num(p, 'physical_damage_max'), num(p, 'critical_strike_chance'), num(p, 'attack_time')]
    elif any(p.get(k) for k in ('armour', 'evasion', 'energy_shield')): out[n] = [num(p, 'armour'), num(p, 'evasion'), num(p, 'energy_shield')]
if len(out) < 600 or out.get('Giant Maul') != [104, 156, 500, 1000]: sys.exit('the game data does not look right: %d bases, Giant Maul %r' % (len(out), out.get('Giant Maul')))
if any(re.search(r'[:|"\\]', n) for n in out): sys.exit('a base name has a character the packed list cannot hold')
# one string, not an object: the live dashboard stores the file as JSON, where every quote costs two bytes
line = 'const BASE_STATS = Object.fromEntries("' + '|'.join(n + ':' + ','.join(map(str, v)) for n, v in sorted(out.items())) + '".split("|").map((x) => { const [n, v] = x.split(":"); return [n, v.split(",").map(Number)]; }));   // local/tools/base_stats.py\n'
src = open(LIVE, encoding='utf-8').read(); m = re.search(r'^const BASE_STATS = .*\n', src, re.M)
if not m: sys.exit('dashboard/live.js has no BASE_STATS line')
if '--check' in sys.argv: sys.exit(0 if m.group(0) == line else 'BASE_STATS is out of date: run local/tools/base_stats.py')
open(LIVE, 'w', encoding='utf-8').write(src[:m.start()] + line + src[m.end():]); print(len(out), 'bases,', len(line), 'bytes')
