#!/usr/bin/env python3
"""level_plans.py [--list <skills.json>] [plan.json ...]: the levelling plans the page has ready, and the skills its form offers, in local/data/level_plans.json (build.py puts it in
dashboard/level.js). Plans come from analysis/scripts/levelplan.py --out, the skills from its --list. A plan for the same Ascendancy and skill replaces the old one; none are taken out."""
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..', '..', 'analysis', 'scripts')); from levelslim import slim
OUT = os.path.join(H, '..', 'data', 'level_plans.json'); a = sys.argv[1:]; rd = lambda p: json.load(open(p, encoding='utf-8'))
D = rd(OUT) if os.path.exists(OUT) else {'plans': [], 'skills': {}}
if '--list' in a: i = a.index('--list'); D['skills'] = rd(a[i + 1]); del a[i:i + 2]
for p in a:
    P = slim(rd(p))
    if P['first'] != 1: sys.exit(p + ' does not start at act 1')
    D['plans'] = [x for x in D['plans'] if (x['asc'], x['skill']) != (P['asc'], P['skill'])] + [P]
D['plans'].sort(key=lambda x: (x['asc'], x['skill'])); open(OUT, 'w', encoding='utf-8').write(json.dumps(D, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(D['plans']), 'plans,', len(D['skills']), 'skills,', os.path.getsize(OUT), 'bytes')
