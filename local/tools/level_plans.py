#!/usr/bin/env python3
"""level_plans.py [--list <skills.json>] [--todo [all]] [plan.json ...]: what the Levelling plans page has at hand, in local/data/level_plans.json (build.py puts it in dashboard/level.js):
  plans   the ready ones, made by analysis/scripts/levelplan.py --out. One for the same Ascendancy and skill replaces the old one; one that is no longer among the builds goes
  texts   what supports, Spirit skills and Ascendancy passives do, once for all plans
  skills  the skills the form offers, with their weapons (levelplan.py --list)
  builds  this league's most played builds of every Ascendancy (top_builds.json), those a plan can be made for: {Ascendancy: [[skill, players]]}
  trees   whose passives a plan would go by: {"Ascendancy|skill" or "Ascendancy": [players read, league]}. Without an entry it rests on Path of Building alone, and the page says so
--todo prints, for .github/workflows/level-plans.yml, the builds without an up-to-date plan: none yet, an older planner (PV), another league, tools from before a newer patch (engine.json) or a new Path of Building tree. "all": every one."""
import collections, gzip, json, os, re, sys, urllib.request
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..'); S = os.path.join(R, 'analysis', 'scripts'); sys.path.insert(0, S); from levelslim import slim
OUT = os.path.join(H, '..', 'data', 'level_plans.json'); a = sys.argv[1:]; rd = lambda p: json.load(open(p, encoding='utf-8')); TOP = rd(os.path.join(H, '..', 'data', 'top_builds.json')); PV = int(re.search(r'^PV = (\d+)', open(os.path.join(S, 'levelplan.py'), encoding='utf-8').read(), re.M)[1])
# On poe.ninja's list of main skills, and played beside another one: a way to travel, exposure, a totem, armour break. Our own reading, 30 Dec 2026 (rules.json, levelling)
BESIDE = {'Frost Bomb', 'Leap Slam', 'Whirling Blades', 'Orb of Storms', 'Armour Breaker', 'Forge Hammer', 'Tornado', 'Rending Dash', 'Shockwave Totem', 'Snipe', 'Lightning Warp', 'Disengage', 'Escape Shot', 'Oil Grenade', 'Toxic Growth', 'Glacial Lance'}
PATCH = (lambda d: (d.get('reads') or {}).get('2') or d)(rd(os.path.join(R, 'analysis', 'references', 'engine.json')))['patch']; short = lambda v: v.split('.')[:3]   # the first plans did not keep theirs: 1.0.1 (as in src/level.js)
MOST = 3   # builds of an Ascendancy
D = rd(OUT) if os.path.exists(OUT) else {}
def builds(skills):
    B = collections.defaultdict(list)
    for k, v in TOP['builds'].items():
        c, s = k.split('|')
        if s in skills and s not in BESIDE: B[c].append([s, v['n']])
    return {c: sorted(L, key=lambda x: -x[1])[:MOST] for c, L in sorted(B.items())}
def trees():
    """as levelplan.py's goal() chooses them: every top player of the very build this league (`main`), else four builds of the very skill, else of the Ascendancy, and this league's own read before last league's of the Ascendancy"""
    REL = 'https://github.com/lifan-builds/poe2brain/releases/download/build-index/'; get = lambda n: urllib.request.urlopen(urllib.request.Request(REL + n, headers={'User-Agent': 'poe2-dashboard'}), timeout=90).read(); N, G = collections.Counter(), collections.defaultdict(set)
    for s in json.loads(get('manifest.json'))['slices']:
        if s['mode'] != 'sc_trade': continue
        for b in json.loads(gzip.decompress(get(s['asset'])))['builds']:
            if b.get('pob_code'):
                for k in (b['ascendancy_name'], b['ascendancy_name'] + '|' + b['main_skill']): N[k] += 1; G[k].add(s['league'])
    T = {k: [n, ', '.join(sorted(G[k]))] for k, n in sorted(N.items()) if n >= 4}
    for k, v in TOP['builds'].items():
        if v.get('notables') and k not in T: T[k] = [v.get('notables_n') or 0, v.get('notables_league') or TOP['league']]
        c = k.split('|')[0]
        if v.get('notables') and v.get('notables_league') in (None, TOP['league']) and TOP['league'] not in T.get(c, [0, ''])[1]: T[c] = [v.get('notables_n') or 0, TOP['league']]
    try: LT = {k: v for k, v in rd(os.path.join(R, 'analysis', 'references', 'level_trees.json'))['builds'].items() if v['league'] == TOP['league']}
    except OSError: LT = {}
    for k, v in LT.items():
        T[k] = [v['n'], v['league']]; c = k.split('|')[0]
        if TOP['league'] not in T.get(c, [0, ''])[1]: T[c] = [sum(x['n'] for y, x in LT.items() if y.split('|')[0] == c), v['league']]
    for k, v in TOP['builds'].items():
        if v.get('main') and '|*' not in k: T[k] = [v['main_n'], TOP['league']]
    return T
if '--list' in a: i = a.index('--list'); D['skills'] = rd(a[i + 1]); del a[i:i + 2]
D['builds'] = builds(D.get('skills') or {}); stale = lambda P: (lambda t: bool(t) and TOP['league'] in t[1] and TOP['league'] not in ((P.get('goal') or {}).get('league') or ''))((D.get('trees') or {}).get(P['asc'] + '|' + P['skill']) or (D.get('trees') or {}).get(P['asc'])); want = [(c, s) for c, L in D['builds'].items() for s, _ in L]; old = {(p['asc'], p['skill']): p for p in D.get('plans') or []}
if '--todo' in a:
    alls = 'all' in a; print(json.dumps([dict(asc=c, skill=s, id=re.sub(r'\W+', '_', c + '-' + s)) for c, s in want if alls or (c, s) not in old or old[c, s].get('pv') != PV or old[c, s].get('league') != TOP['league'] or short(old[c, s].get('patch', '1.0.1')) != short(PATCH) or stale(old[c, s])])); sys.exit(0)
X = D.setdefault('texts', {})
for p in a:
    P = slim(rd(p))
    if P['first'] != 1: sys.exit(p + ' does not start at act 1')
    old[P['asc'], P['skill']] = P
for P in old.values():
    for A in P['acts']:
        for s in A['supports'] + A['buffs'] + A['ascend']:
            if s.get('text'): X[s['name']] = s.pop('text')
n = dict((tuple([c, s]), k) for c, L in D['builds'].items() for s, k in L); D['plans'] = sorted((P for k, P in old.items() if k in n), key=lambda P: -n[P['asc'], P['skill']])
used = {s['name'] for P in D['plans'] for A in P['acts'] for s in A['supports'] + A['buffs'] + A['ascend']}; D['texts'] = {k: X[k] for k in sorted(X) if k in used}
try: D['trees'] = trees()
except Exception as e: print('the build index was not read, the last list of trees stays:', repr(e)[:120])
D['league'] = TOP['league']; open(OUT, 'w', encoding='utf-8').write(json.dumps(D, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(D['plans']), 'plans of', len(want), 'builds,', len(D['skills']), 'skills,', os.path.getsize(OUT), 'bytes')
