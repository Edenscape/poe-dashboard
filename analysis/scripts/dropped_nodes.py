#!/usr/bin/env python3
"""dropped_nodes.py: which of the build's passives Path of Building throws away when it loads the build.

usage: <poe2brain>/.venv/bin/python dropped_nodes.py --build build.xml --tree <pob>/src/TreeData/1_0/tree.json [--group 7]

Prints JSON: {"in_code": n, "kept": n, "dropped": [{"id", "name", "stats", "unlock_constraint"}], "points_used_pob": n}.
A dropped node is one the player has in game (it is in the exported code) but PoB cannot path to, most often a node
with an unlockConstraint (for example Aspect of the Sisters) used as a path. Its effect is missing from every number,
and poe2brain's point audit counts it as a missing point. Add each dropped node's stats back as a Custom Modifier
block in the active ConfigSet before measuring, and never report the shortfall as missing campaign points.
"""
import argparse, json, re
from poe2brain.mcp.common import get_build_service

ap = argparse.ArgumentParser()
ap.add_argument('--build', required=True); ap.add_argument('--tree', required=True); ap.add_argument('--group', type=int)
a = ap.parse_args()
x = open(a.build, encoding='utf-8').read()
ids = set(int(i) for i in re.search(r'<Spec [^>]*nodes="([^"]*)"', x).group(1).split(',') if i)
T = json.load(open(a.tree))['nodes']
svc = get_build_service()
svc.load_build(a.build, slot='dropchk', skill_group=a.group)
res = svc.bridge.call('audit_build', {'slot': 'dropchk', 'apply': False}, timeout=300)
kept = set(res['tree']['allocatedNodeIds'])
out = []
for i in sorted(ids - kept):
    n = T.get(str(i), {})
    out.append({'id': i, 'name': n.get('name'), 'stats': n.get('stats', []), 'unlock_constraint': (n.get('unlockConstraint') or {}).get('nodes')})
print(json.dumps({'in_code': len(ids), 'kept': len(ids & kept), 'dropped': out,
                  'points_used_pob': res['character'].get('passivePointsUsed')}, ensure_ascii=False))
