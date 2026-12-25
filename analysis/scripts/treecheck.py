#!/usr/bin/env python3
"""Check that dropping passive nodes keeps every allocated node connected to the class start, in every weapon set.
usage: treecheck.py build.xml tree.json "label:id,id" ...   prints, per label, the nodes newly cut off on the main tree ("main")
and in weapon sets 1 to 3. A set's nodes may only hang from the main tree or their own set (wsets.py)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wsets import State, Tree, ints
x = open(sys.argv[1], encoding='utf-8', errors='replace').read(); t = Tree(json.load(open(sys.argv[2], encoding='utf-8'))['nodes'], x); s = State(x, t)
nm = lambda n: 'main' if not n else n
base = s.orphans(); out = {'start': sorted(t.start), 'base': {nm(n): len(v) for n, v in base.items()}, 'tests': {}}
for a in sys.argv[3:]:
    lab, ids = a.split(':', 1); new = s.apply({'dealloc': ints(ids)})[0].orphans()
    out['tests'][lab] = {nm(n): ['%s (%d)' % (t.name(i), i) for i in sorted(new[n] - base[n])] for n in new}
print(json.dumps(out, indent=1, ensure_ascii=False))
