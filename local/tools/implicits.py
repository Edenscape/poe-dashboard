"""The implicit every base comes with, read from RePoE's export of the game files, written into dashboard/craft_engine.js.
Copied item text does not always say which line is the implicit, so the crafting page needs to know it.
Usage: python local/tools/implicits.py [--check] [--from DIR with base_items.json and mods.json]"""
import json, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
ENGINE = os.path.join(ROOT, 'dashboard', 'craft_engine.js'); SITE = 'https://repoe-fork.github.io/poe2/'
def get(name):
    if '--from' in sys.argv: return json.load(open(os.path.join(sys.argv[sys.argv.index('--from') + 1], name + '.json'), encoding='utf-8'))
    with urllib.request.urlopen(urllib.request.Request(SITE + name + '.min.json', headers={'User-Agent': 'poe-dashboard'}), timeout=120) as r: return json.load(r)
bases, mods = get('base_items'), get('mods')
want = [b['n'] for b in json.load(open(os.path.join(ROOT, 'local', 'data', 'cr_index.json'), encoding='utf-8'))['bases']]
by = {}
for v in bases.values(): by.setdefault(v.get('name'), []).append(v)
out, unknown = {}, []
for n in dict.fromkeys(want):
    L = by.get(n)
    if not L: unknown.append(n); continue
    v = next((x for x in L if x.get('release_state') == 'released'), L[0])
    t = [mods[i].get('text') for i in v.get('implicits') or [] if i in mods]
    t = '\n'.join(re.sub(r'\[(?:[^\]|]*\|)?([^\]]*)\]', r'\1', x) for x in t if x)
    if t: out.setdefault(t, []).append(n)
if len(unknown) > len(want) * 0.1 or len(out) < 40: sys.exit('the game data does not look right: %d bases unknown, %d implicits' % (len(unknown), len(out)))
line = '  const BASE_IMPLICITS = ' + json.dumps({k: '|'.join(sorted(v)) for k, v in sorted(out.items())}, ensure_ascii=False, separators=(',', ':')) + ';   // local/tools/implicits.py\n'
s = open(ENGINE, encoding='utf-8').read(); m = re.search(r'  const BASE_IMPLICITS = .*\n', s)
if not m: sys.exit('no BASE_IMPLICITS line in craft_engine.js')
if '--check' in sys.argv: print('OK' if m.group(0) == line else 'the game has other implicits now: run local/tools/implicits.py'); sys.exit()
open(ENGINE, 'w', encoding='utf-8', newline='\n').write(s[:m.start()] + line + s[m.end():])
print('%d implicits on %d bases, %d bases without game data %s, %d bytes' % (len(out), sum(map(len, out.values())), len(unknown), unknown[:5], len(line)))
