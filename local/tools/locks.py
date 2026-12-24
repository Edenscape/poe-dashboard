"""Write the passives that stay locked until others are taken into src/tree.js, from Path of Building's tree.

  python3 local/tools/locks.py TREE_JSON      (src/TreeData/<version>/tree.json; then python3 build.py)

{passive: [the passives it needs]}. The Oracle's secret passives all need The Unseen Path, so they are one list."""
import collections, json, re, sys
from pathlib import Path
P = Path(__file__).resolve().parents[2] / 'src' / 'tree.js'
T = json.load(open(sys.argv[1], encoding='utf-8'))['nodes']; by = collections.defaultdict(list)
for k, v in T.items():
    n = (v.get('unlockConstraint') or {}).get('nodes')
    if n: by[tuple(sorted(n))].append(int(k))
js = '[' + ', '.join('[[%s], [%s]]' % (', '.join(map(str, n)), ', '.join(map(str, sorted(ids)))) for n, ids in sorted(by.items(), key=lambda q: len(q[1]))) + ']'
s = P.read_text(encoding='utf-8'); s, c = re.subn(r'(/\* locks \*/).*?(/\* /locks \*/)', lambda m: m.group(1) + ' ' + js + ' ' + m.group(2), s, flags=re.S)
assert c == 1; P.write_text(s, encoding='utf-8'); print(len(by), 'sets of needs,', sum(map(len, by.values())), 'locked passives')
