#!/usr/bin/env python3
"""top_counts.py: keep the passives that top players of ONE build take, read on demand from poe.ninja (references/top-trees.md).

  python -X utf8 top_counts.py --dir <the run's dir> --tree <tree.json> --ascendancy "Deadeye" --skill "Ice Shot"
         --json '<what the page script returned>'  [--repo <a clone of Edenscape/poe-dashboard>]

The page script returns {"n": codes read, "c": {node id: percent of them}}. This keeps every notable's share in
<dir>/top_counts.json, where autoplan.py finds them for this build, and with --repo also in local/data/top_builds.json
(only for a build that file already lists), so the next release carries them for everybody.
poe.ninja allows about 100 code reads an hour: read one build per analysis, never a list of builds."""
import argparse, datetime, json, os, sys
ap = argparse.ArgumentParser()
for k in ('--dir', '--tree', '--ascendancy', '--skill', '--json'): ap.add_argument(k, required=True)
ap.add_argument('--repo'); ap.add_argument('--day')
A = ap.parse_args()
raw = json.loads(open(A.json[1:], encoding='utf-8').read() if A.json.startswith('@') else A.json)
if isinstance(raw, str): raw = json.loads(raw)   # the browser tool hands a string back in quotes
n, c = int(raw.get('n') or 0), raw.get('c') or {}
if n < 10: sys.exit('only %d codes were read: too few to say what top players take. Nothing was kept.%s' % (n, ' poe.ninja said to wait: do not try again within the hour.' if raw.get('blocked') else ''))
nodes = {k: v for k, v in (json.load(open(A.tree, encoding='utf-8')).get('nodes') or {}).items() if isinstance(v, dict)}
keep = {}
for i, p in c.items():
    t = nodes.get(str(i)) or {}
    if t.get('isNotable') and not t.get('ascendancyName') and not t.get('isKeystone') and float(p) >= 1: keep[str(i)] = int(round(float(p)))   # the low ones too: how low says whether top players leave it, or too few were read to tell
keep = dict(sorted(keep.items(), key=lambda t: -t[1]))
day = A.day or datetime.date.today().isoformat()
HERE = os.path.dirname(os.path.abspath(__file__)); league = ''   # the league being played, as the prices name it: beside the kit, or in the repository
for p in ([os.path.join(A.repo, 'local', 'data', 'cr_prices.json')] if A.repo else []) + [os.path.join(HERE, '..', 'cr_prices.json'), os.path.join(HERE, '..', '..', 'local', 'data', 'cr_prices.json')]:
    try: league = json.load(open(p, encoding='utf-8'))['league']; break
    except (OSError, ValueError, KeyError): pass
out = {'ascendancy': A.ascendancy, 'skill': A.skill, 'n': n, 'at': day, 'league': league, 'all': True, 'notables': keep}
os.makedirs(A.dir, exist_ok=True)
json.dump(out, open(os.path.join(A.dir, 'top_counts.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
said = '%d notables that 35%% or more of %d top %s %s characters take: kept for this build' % (sum(v >= 35 for v in keep.values()), n, A.ascendancy, A.skill)
if A.repo:
    p = os.path.join(A.repo, 'local', 'data', 'top_builds.json'); d = json.load(open(p, encoding='utf-8')); e = d['builds'].get('%s|%s' % (A.ascendancy, A.skill))
    if e is None: said += '; not added to the app\'s file, which has no entry for this build (run local/tools/read_top_builds.js to make one)'
    else:
        e.update(notables=keep, notables_n=n, notables_at=day, notables_all=True, notables_league=league or d.get('league'))
        json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); said += ', and in the app\'s file for the next release'
print(said + '. Most taken: ' + ', '.join('%s %d%%' % (' '.join((nodes[i].get('name') or i).split()), v) for i, v in list(keep.items())[:6]))
