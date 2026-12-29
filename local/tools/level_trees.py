#!/usr/bin/env python3
"""level_trees.py "<Ascendancy>" "<Main skill>" <answer.json>: keeps how many top players take each passive (every one, small ones too) in analysis/references/level_trees.json, for levelplan.py.
The answer is {"n": characters read, "c": {passive id: percent, from 20 up}}, from the page script in analysis/references/top-trees.md with 35 changed to 20: read in a browser, 15 characters, one build at a time and
an hour between builds. No names are in it. Then level_plans.py, and the plan is made again (.github/workflows/level-plans.yml)."""
import datetime, json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(H, '..', '..', 'analysis', 'references', 'level_trees.json'); asc, skill, f = sys.argv[1:4]; a = json.load(open(f, encoding='utf-8'))
if a['n'] < 10: sys.exit('only %d characters were read: too few' % a['n'])
D = json.load(open(P, encoding='utf-8')) if os.path.exists(P) else {'about': 'Percent of top players (level 96 and up) that take each passive, read from poe.ninja in a browser (local/tools/level_trees.py)', 'builds': {}}
D['builds'][asc + '|' + skill] = dict(n=a['n'], at=datetime.date.today().isoformat(), league=json.load(open(os.path.join(H, '..', 'data', 'top_builds.json'), encoding='utf-8'))['league'], c={k: round(v) for k, v in a['c'].items() if v >= 20})
D['builds'] = dict(sorted(D['builds'].items())); open(P, 'w', encoding='utf-8').write(json.dumps(D, separators=(',', ':')) + '\n'); print(len(D['builds']), 'builds', os.path.getsize(P), 'bytes')
