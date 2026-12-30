#!/usr/bin/env python3
"""build_ids.py [--check]: two files from Path of Building's tree and gem list. First, the game's own names of passives, gems and ascendancies, into local/data/build_ids.json, for the .build files the page makes (src/planner.js).

The format is Grinding Gear Games' own (pathofexile.com/developer/docs/game, Build Planner, marked experimental). The names come from Path of Building's tree and gem list, so run it
after a patch, once analysis/scripts/engine.py has installed the pinned version. --check: every passive and gem of the ready levelling plans has one.
Second, local/data/class_nodes.txt: passives that read differently for each class. The game swaps some near a class's start (Remorseless is Guts and Glory for a Duelist); treemap.json has the
Duelist's, and this has the others, one a line: id, class (empty: every class without its own), name, effect. build.py puts it in main.js (forClass in src/core.js)."""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); F = os.path.join(H, '..', 'data', 'build_ids.json'); SRC = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src', 'Data')
def treefile(): return next(json.load(open(os.path.join(w, 'engine.json'), encoding='utf-8'))['tree'] for w in (os.environ.get('POE2_WORK') or '/home/claude/work', os.path.join(os.path.expanduser('~'), 'poe2-analysis')) if os.path.exists(os.path.join(w, 'engine.json')))
def make():
    tree = treefile(); T = json.load(open(tree, encoding='utf-8')); gems = {}
    for b in re.split(r'\n\t\["Metadata', open(os.path.join(SRC, 'Gems.lua'), encoding='utf-8').read())[1:]:
        k = 'Metadata' + b[:b.index('"')]; n = re.search(r'\n\t\tname = "([^"]*)"', b); g = re.search(r'gameId = "([^"]*)"', b)
        if n: gems.setdefault(n[1], g[1] if g else k)
    pre = 'Metadata/Items/'; return {'tree': os.path.basename(os.path.dirname(tree)), 'p': {k: v['stringId'] for k, v in T['nodes'].items() if isinstance(v, dict) and v.get('stringId') and not v.get('isOnlyImage')},
            'g': {n: g[len(pre):] if g.startswith(pre) else g for n, g in sorted(gems.items())}, 'a': {a['name']: a.get('internalId') or a.get('id') for c in T['classes'] for a in c.get('ascendancies') or []}}
def classes(T):
    R = {str(r['id']): r for f in ('treemap', 'asctrees') for r in json.load(open(os.path.join(H, '..', 'data', f + '.json'), encoding='utf-8'))['rows']}; out = []; one = lambda n: [' '.join(n['name'].split()), ' / '.join(' '.join(s.split()) for s in n.get('stats') or [])]
    for i, n in T['nodes'].items():
        o = n.get('options') if isinstance(n, dict) else None; r = R.get(i)
        if not isinstance(o, dict) or not r: continue
        L = [('', one(n))] + [(c, one(y)) for c, y in o.items() if y.get('name')]; now = [' '.join(r['name'].split()), r['effect']]
        if len(L) > 1: out += ['\t'.join([i, c] + w) for c, w in L if w != now or c and L[0][1] != now and c != 'Duelist']
    return out
def main():
    if '--check' not in sys.argv:
        D = make(); open(F, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, separators=(',', ':')) + '\n'); print(len(D['p']), 'passives,', len(D['g']), 'gems,', len(D['a']), 'ascendancies,', os.path.getsize(F), 'bytes')
        L = classes(json.load(open(treefile(), encoding='utf-8'))); open(os.path.join(H, '..', 'data', 'class_nodes.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(L) + '\n'); print(len(L), 'versions of passives for other classes')
    D = json.load(open(F, encoding='utf-8')); miss = set()
    for p in json.load(open(os.path.join(H, '..', 'data', 'level_plans.json'), encoding='utf-8'))['plans']:
        if p['asc'] not in D['a']: miss.add(p['asc'])
        for a in p['acts']:
            miss |= {i for s in a['tree'] + a['ascend'] for i in s['ids'] if str(i) not in D['p']} | {i for i in a.get('small') or [] if str(i) not in D['p']} | {n for n in [a['skill']] + [s['name'] for s in a['supports'] + a['buffs']] if n not in D['g']}
    print('missing: ' + ', '.join(map(str, sorted(miss, key=str))) if miss else 'every passive and gem of the ready plans has its name'); return bool(miss)
if __name__ == '__main__': sys.exit(main())
