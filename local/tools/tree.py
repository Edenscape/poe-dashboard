"""Bring the passive tree datasets (treemap.json, asctrees.json) up to Path of Building's current tree.

  python3 local/tools/tree.py NEW_TREE_JSON OLD_TREE_JSON [--check]

Applies only what differs between the two trees (src/TreeData/<version>/tree.json at two Path of Building commits):
the datasets hold the Duelist's own versions of the starting-area nodes, his choices and curated text, which must stay.
"""
import json, math, sys, collections
from pathlib import Path
DATA = Path(__file__).resolve().parents[1] / 'data'
T = json.load(open(sys.argv[1], encoding='utf-8')); check = '--check' in sys.argv
C = T['constants']; R = C['orbitRadii']; A = C.get('orbitAnglesByOrbit'); G = T['groups']
def pos(n):
    g = n.get('group'); g = G[g - 1] if isinstance(G, list) else G[str(g)]
    o, i = n.get('orbit', 0), n.get('orbitIndex', 0)
    a = A[o][i] if A else math.radians(360 / C['skillsPerOrbit'][o] * i)
    return g['x'] + R[o] * math.sin(a), g['y'] - R[o] * math.cos(a)
N = {int(k): v for k, v in T['nodes'].items()}
nb = collections.defaultdict(set)
for i, n in N.items():
    for c in n.get('connections', []):
        c = c['id'] if isinstance(c, dict) else c
        if c in N: nb[i].add(c); nb[c].add(i)
def kind(n): return 'Keystone' if n.get('isKeystone') else 'Notable' if n.get('isNotable') else 'Jewel socket' if n.get('isJewelSocket') else 'Mastery' if n.get('isOnlyImage') or n.get('isMastery') else 'Normal'
OLD = {int(k): v for k, v in json.load(open(sys.argv[2], encoding='utf-8'))['nodes'].items()}
ob = collections.defaultdict(set)
for i, n in OLD.items():
    for c in n.get('connections', []): ob[i].add(c['id']); ob[c['id']].add(i)
if __name__ == '__main__':
    for f in ('treemap.json', 'asctrees.json'):
        d = json.load(open(DATA / f, encoding='utf-8')); asc = f == 'asctrees.json'
        gone = [r for r in d['rows'] if r['id'] not in N]; rows = [r for r in d['rows'] if r['id'] in N]; have = {r['id']: r for r in rows}
        new = [i for i in N if i not in OLD and i not in have and not N[i].get('isOnlyImage') and bool(N[i].get('ascendancyName')) == asc]; log = []
        for i in new:
            x, y = pos(N[i]); r = {'id': i, 'x': round(x), 'y': round(y), 'kind': kind(N[i]), 'name': N[i]['name'], 'effect': ' / '.join(N[i]['stats']), 'links': '', 'taken': '', 'asc': int(asc)}
            if asc: r = {'ascendancy': N[i]['ascendancyName'], **{k: v for k, v in r.items() if k != 'taken'}}
            rows.append(r); have[i] = r
        L = {r['id']: [int(x) for x in str(r['links']).split(',') if x] for r in rows}
        for i, r in have.items():
            L[i] = [j for j in L[i] if j in have and not (j in ob[i] and j not in nb[i])]
        for i in have:
            for j in nb[i]:
                if j > i and j in have and j not in ob[i] and j not in L[i] and i not in L[j]: L[i].append(j)
        for i, r in have.items():
            old = dict(r); n, o = N[i], OLD.get(i)
            if o and n.get('stats') != o.get('stats'): r['effect'] = ' / '.join(n['stats'])
            if o and n['name'] != o['name']: r['name'] = n['name']
            if o and math.dist(pos(n), pos(OLD[i]) if n.get('group') == o.get('group') else (r['x'], r['y'])) > 25: r['x'], r['y'] = map(round, pos(n))
            r['links'] = ','.join(map(str, L[i]))
            if r != old: log.append((i, old['name'], [k for k in r if r[k] != old[k]], r['name']))
        print(f, 'gone', [(r['id'], r['name'], r.get('taken')) for r in gone], '\n new', [(i, N[i]['name'], have[i]['links'], have[i]['x'], have[i]['y']) for i in new], '\n changed', len(log), log)
        if not check: d['rows'] = rows; json.dump(d, open(DATA / f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
