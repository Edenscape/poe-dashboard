#!/usr/bin/env python3
"""postfix.py --doc doc.json --build build.xml --tree pob/src/TreeData/1_0/tree.json [--current current_doc.json]
Fills in what assemble.py cannot know from the module outputs, in place, and prints what it changed:
  - detail.tree_sets {set1,set2,set3: [node ids]} from <WeaponSet1..3 nodes>, which the tree map colours by;
  - detail.tree.rows with kind core / set / pool (core = Spec nodes in no weapon set, leaving out ascendancy,
    quest-reward and class-start nodes; pool = core + the largest set). Existing rows are kept as kind info.
  - with --current (the character doc as db_get saved it before this run): history, the progress points the dashboard
    draws, one {at, sus_dps, ehp, life, phys} per analysis, the last 30 kept, written at the top level of doc.json.
Builds without weapon-set passives are left as they are. Never fails the run: a problem is printed and skipped."""
import argparse, json, re, sys
a = argparse.ArgumentParser(); a.add_argument('--doc', required=True); a.add_argument('--build', required=True); a.add_argument('--tree'); a.add_argument('--current')
a = a.parse_args()
doc = json.load(open(a.doc)); D = doc.get('analysis', doc).get('detail', doc.get('detail'))
if D is None: sys.exit('no analysis.detail in ' + a.doc)
x = open(a.build, encoding='utf-8', errors='replace').read()
ids = lambda s: [int(n) for n in s.split(',') if n.strip().isdigit()]
sets = {}
for m in re.finditer(r'<WeaponSet([123])\b[^>]*\bnodes="([^"]*)"', x):
    if ids(m.group(2)): sets['set' + m.group(1)] = ids(m.group(2))
done = []
if not sets:
    print('no weapon-set passives: tree rows left as they are')
else:
    D['tree_sets'] = sets; done.append('tree_sets ' + ', '.join('%s %d' % (k, len(v)) for k, v in sorted(sets.items())))
    spec = re.search(r'<Spec\b[^>]*\bnodes="([^"]*)"', x); spec = ids(spec.group(1)) if spec else []
    skip = set()
    try:
        N = json.load(open(a.tree))['nodes']
        for k, v in N.items():
            if v.get('ascendancyName') or v.get('isFreeAllocate') or 'classStartIndex' in v or v.get('isAscendancyStart'):
                if str(k).isdigit(): skip.add(int(k))
    except Exception as e:
        print('tree.json not read (%s): core count includes ascendancy and quest nodes' % e)
    inset = set(n for v in sets.values() for n in v)
    core = [n for n in spec if n not in inset and n not in skip]
    T = D.setdefault('tree', {}); old = [dict(r, kind=r.get('kind') or 'info') for r in T.get('rows', []) if r.get('kind') not in ('core', 'set', 'pool')]
    rows = [{'label': 'Passive tree, every weapon set', 'kind': 'core', 'points': len(core), 'mastery': '', 'note': 'Points shared by all weapon sets.'}]
    for k in sorted(sets):
        rows.append({'label': 'Weapon set ' + k[-1], 'kind': 'set', 'points': len([n for n in sets[k] if n not in skip]), 'mastery': '', 'note': ''})
    big = max(len([n for n in v if n not in skip]) for v in sets.values())
    rows.append({'label': 'Passive point pool', 'kind': 'pool', 'points': len(core) + big, 'mastery': '', 'note': 'Core plus the largest weapon set.'})
    T['rows'] = rows + old; done.append('tree rows: core %d, pool %d' % (len(core), len(core) + big))
if a.current:
    try:
        raw = open(a.current, encoding='utf-8').read()
        cur = None
        for line in raw.splitlines():
            line = line.strip()
            if line.startswith('{'):
                o = json.loads(line); cur = o.get('data', o) if isinstance(o, dict) else None
        cur = cur or {}
        h = cur.get('history') if isinstance(cur.get('history'), list) else []
        old = cur.get('analysis') or {}
        def point(an):
            d = an.get('detail') or {}; k = d.get('kpis') or {}
            ph = next((x.get('max_hit') for x in d.get('defence') or [] if 'phys' in str(x.get('type', '')).lower()), None)
            if not (an.get('done_at') and k.get('sustainable_dps') is not None): return None
            gear = {c.get('slot'): c.get('item') for c in d.get('coverage') or [] if str(c.get('area', '')).startswith('Gear') and c.get('slot') and c.get('item')}
            p = {'at': an.get('done_at'), 'sus_dps': k.get('sustainable_dps'), 'sheet_dps': k.get('sheet_dps'), 'ehp': k.get('ehp'), 'life': k.get('life'), 'phys': ph}
            if cur.get('level'): p['level'] = cur.get('level')
            if gear: p['gear'] = gear   # the dashboard's Then and now compares these slot by slot
            return p
        for an in (old, doc.get('analysis', {})):   # the previous analysis too, if history never had it
            pt = point(an)
            if pt and not any(x.get('at') == pt['at'] for x in h): h.append(pt)
        h.sort(key=lambda x: str(x.get('at'))); 
        same = lambda p, q: all(p.get(k) == q.get(k) for k in ('sus_dps', 'ehp', 'level'))
        h = [p for i, p in enumerate(h) if i + 1 == len(h) or not same(p, h[i + 1])]   # a rerun with the same result is not progress
        doc['history'] = h[-5:]; done.append('history %d points' % len(doc['history']))
    except Exception as e:
        print('history skipped (%s)' % e)
json.dump(doc, open(a.doc, 'w'), ensure_ascii=False)
print('; '.join(done) or 'nothing changed')
