#!/usr/bin/env python3
"""Check that dropping passive nodes keeps every allocated node connected to the class start, in every weapon set.
usage: treecheck.py build.xml tree.json "label:id,id" ...   prints, per label and weapon set, the nodes cut off."""
import re, json, sys
x = open(sys.argv[1], encoding='utf8').read(); t = json.load(open(sys.argv[2])); N = t['nodes']
s = x[x.index('<Spec'):x.index('</Spec>')]
spec = re.search(r'<Spec [^>]*>', s).group(0)
cls = re.search(r'<Build [^>]*className="([^"]+)"', x).group(1)
core = [int(i) for i in re.search(r'nodes="([^"]*)"', spec).group(1).split(',') if i]
ws = {}
for n in (1, 2, 3):
    m = re.search(r'<WeaponSet%d[^>]*nodes="([^"]*)"' % n, s); ws[n] = [int(i) for i in m.group(1).split(',') if i] if m else []
adj = {}
for k, v in N.items():
    if not isinstance(v, dict): continue
    for c in v.get('connections', []):
        a, b = int(k), c['id']; adj.setdefault(a, set()).add(b); adj.setdefault(b, set()).add(a)
start = [int(k) for k, v in N.items() if isinstance(v, dict) and cls in (v.get('classesStart') or [])]
asc = lambda i: bool((N.get(str(i)) or {}).get('ascendancyName') or (N.get(str(i)) or {}).get('isFreeAllocate'))  # quest-reward nodes have no connections
def cut(alloc):
    alloc = set(alloc) | set(start); seen = set(start); q = list(start)
    while q:
        c = q.pop()
        for nb in adj.get(c, ()):
            if nb in alloc and nb not in seen: seen.add(nb); q.append(nb)
    return sorted(i for i in alloc - seen if not asc(i))
nm = lambda i: (N.get(str(i)) or {}).get('name', str(i))
out = {'start': start, 'base': {n: len(cut(core + ws[n])) for n in ws}, 'tests': {}}
for a in sys.argv[3:]:
    lab, ids = a.split(':', 1); drop = [int(i) for i in ids.split(',') if i]
    out['tests'][lab] = {n: [nm(i) + ' (' + str(i) + ')' for i in cut([i for i in core + ws[n] if i not in drop])] for n in ws}
print(json.dumps(out, indent=1, ensure_ascii=False))
