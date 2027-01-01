#!/usr/bin/env python3
"""tier_table.py [--pob DIR] --out modtiers.json
Builds the dashboard's `modtiers` dataset from Path of Building's mod data: which mods are prefixes or suffixes and what tier a
roll is, for every item type. Run it again after a game patch that changes mods, upload the file and point datasets/modtiers at it.
Format: {"bases": {base name: profile}, "prof": [[tags]], "keys": [[[tag, 0|1], ...]], "mods": [[side, src, [templates], [[level, keys, lo, hi, (lo2, hi2 ...)], ...]]]}
side 0 = prefix, 1 = suffix; src "" ordinary, "d" desecrated only, "b" Bloodmark (Conquerors of Wraeclast), "e" essence, alloy or another fixed craft."""
import argparse, glob, json, os, re
ap = argparse.ArgumentParser(); ap.add_argument('--pob'); ap.add_argument('--out', required=True); a = ap.parse_args()
D = os.path.join(a.pob or os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2'), 'src', 'Data')
rd = lambda p: open(p, encoding='utf-8', errors='replace').read()
prof, pix, bases = [], {}, {}
for f in sorted(glob.glob(os.path.join(D, 'Bases', '*.lua'))):
    for m in re.finditer(r'\n\tname = "([^"]+)",\n\ttype = "([^"]+)",(.*?)\n\}', rd(f), re.S):
        t = re.search(r'\n\ttags = \{([^}]*)\}', m.group(3)); tags = sorted(x for x in re.findall(r'(\w+) = true', t.group(1))) if t else []
        ty = m.group(2); tags += {'Flask': ['flask'], 'Charm': ['charm'], 'Jewel': ['jewel']}.get(ty, [])
        k = tuple(sorted(set(tags)))
        if k not in pix: pix[k] = len(prof); prof.append(list(k))
        bases[m.group(1)] = pix[k]
NUM = r'\(([+-]?[\d.]+)-([+-]?[\d.]+)\)|([+-]?\d+(?:\.\d+)?)'
def parse(l):
    v = []
    def g(m):
        if m.group(1) is not None: v.append(sorted((float(m.group(1)), float(m.group(2)))))
        else: v.append([float(m.group(3))] * 2)
        return '#'
    t = re.sub(r'\+?(?:%s)' % NUM, g, l); return t.replace('+#', '#'), v
keys, kix, G = [], {}, {}
for fn, src in (('ModItem', ''), ('ModVeiled', 'd'), ('ModBloodmarked', 'b'), ('ModJewel', ''), ('ModCharm', ''), ('ModFlask', '')):
    for line in rd(os.path.join(D, fn + '.lua')).split('\n'):
        m = re.match(r'\s*\["([^"]+)"\] = \{ type = "(Prefix|Suffix)", affix = "[^"]*", (.*?), statOrder = \{[^}]*\}, level = (\d+), group = "([^"]+)", (?:families = \{[^}]*\}, )?weightKey = \{([^}]*)\}, weightVal = \{([^}]*)\}', line)
        if not m: continue
        txt = [re.sub(r'\\n', ' ', x) for x in re.findall(r'"((?:[^"\\]|\\.)*)"', m.group(3))]
        wk = re.findall(r'"([^"]+)"', m.group(6)); wv = [int(float(x)) for x in re.findall(r'[\d.]+', m.group(7))]
        kv = tuple((k, 1 if v else 0) for k, v in zip(wk, wv) if not k.endswith('_mod'))
        if kv not in kix: kix[kv] = len(keys); keys.append([list(x) for x in kv])
        s = src or ('e' if not any(v for k, v in kv) else '')
        P = [parse(l) for l in txt for l in [l]]; tp = tuple(p[0] for p in P); vals = [int(x) if x == int(x) else x for p in P for r in p[1] for x in r]
        G.setdefault((0 if m.group(2) == 'Prefix' else 1, s, m.group(5), tp), []).append([int(m.group(4)), kix[kv]] + vals)
mods = [[k[0], k[1], list(k[3]), sorted(v)] for k, v in sorted(G.items(), key=lambda x: str(x[0]))]
json.dump({'bases': bases, 'prof': prof, 'keys': keys, 'mods': mods}, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(bases), 'bases', len(prof), 'profiles', len(keys), 'weight lists', len(mods), 'mods', os.path.getsize(a.out), 'bytes')
