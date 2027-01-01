#!/usr/bin/env python3
"""finish.py: the last step before writing. Applies the corrections the guide used to make by hand, and for a partial
refresh keeps the previous analysis's results for every section that was not rerun. Rewrites --doc in place.

usage: finish.py --doc doc.json --current <step 1's db_get file> --mods <dir>/mods --build <dir>/build.xml --tree <tree>
                 --measured measured.json --plan plan.json --mode full|smart|custom --sections gear,skills,... [--slots "Belt,Gloves"]
                 [--audit-keep useFrenzyCharges,customMods] [--stages '{"Reading the build": 40, ...}'] [--started <ISO time>]

Corrections (from the 20 Dec 2026 bug sweep, now automatic):
 - boss numbers in extra (sustainable, bosses, first warning) from the measured boss setup when --audit-keep is set
 - evidence on unmeasured weapon rows: "poe2brain offline estimate, not measured in PoB"
 - ascendancy notables named from PoB's tree, not poe2brain's bundled one
 - passives_damage / passives_defence: notables reachable only through a weapon set's nodes are left out
 - checks status limited to ok / warn / bad / info
Partial refresh (--mode smart or custom with fewer than every section):
 - sections not rerun keep the previous detail (supports for skills, passives lists for passives, risks for risks,
   whatif and extra.bosses for bosses); overview, the plan, upgrades, ladder, coverage and tree are always new
 - analysis.sections_at records when each section was last refreshed; analysis.runs (last 5)
   record mode, sections, slots, seconds per stage and what the module stage ran or reused (the Settings tab shows them)
 - analysis.plan stores plan.json, so the next partial refresh starts from it."""
import argparse, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
for k in ('--doc', '--mods', '--build', '--tree', '--measured', '--plan'): ap.add_argument(k, required=True)
ap.add_argument('--current'); ap.add_argument('--mode', default='full'); ap.add_argument('--sections', default='all')
ap.add_argument('--slots', default=''); ap.add_argument('--audit-keep', default=os.environ.get('POE2BRAIN_AUDIT_KEEP', ''))
ap.add_argument('--owned', help='own.json of owned.py: what the rares taken since the last analysis give')
ap.add_argument('--stages', default='{}'); ap.add_argument('--started')
a = ap.parse_args()
ALL = ['gear', 'skills', 'passives', 'bosses', 'risks']
SEC = ALL if a.sections in ('', 'all') else [s.strip() for s in a.sections.split(',') if s.strip() and s.strip() != 'overview']
partial = set(SEC) != set(ALL)
NOW = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())

def jl(p):
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return None
def read_current(p):
    """step 1's db_get file: one JSON object per line, possibly after a short notice; the document is under data."""
    if not p or not os.path.exists(p): return {}
    for line in open(p, encoding='utf-8', errors='replace'):
        i = line.find('{')
        if i < 0: continue
        try: o = json.loads(line[i:])
        except Exception: continue
        if isinstance(o, dict): return o.get('data', o) if isinstance(o.get('data', o), dict) else {}
    return {}

D = json.load(open(a.doc, encoding='utf-8')); AN = D['analysis']; det = AN.setdefault('detail', {})
cur = read_current(a.current); old = (cur.get('analysis') or {}) if isinstance(cur.get('analysis'), dict) else {}
oldd = old.get('detail') or {}
M = jl(a.measured) or {}; plan = jl(a.plan) or {}
X = open(a.build, encoding='utf-8', errors='replace').read()
T = (jl(a.tree) or {}).get('nodes', {})
done = []

# ---- 0. the tools could not be brought up to date (engine.py: engine.json in the work folder, which holds runs/<id>/build/build.xml)
def held(k):
    """the sentence for what engine.py left as it was: '' when everything is on the tested version"""
    k = [{'tree': 'the passive tree'}.get(x, x) for x in dict.fromkeys(str(k or '').split(', ')) if x]
    return 'This analysis ran on the copy of %s already on this computer: the version it was last tested on could not be downloaded. The numbers hold for that copy.' % ' and '.join([', '.join(k[:-1]), k[-1]] if len(k) > 1 else k) if k else ''
w_ = held((jl(os.path.join(os.path.dirname(os.path.abspath(a.build)), '..', '..', '..', 'engine.json')) or {}).get('kept'))
if w_ and isinstance(AN.get('findings'), list) and w_ not in AN['findings']: AN['findings'].append(w_); done.append('tools not updated')

# ---- 1. boss numbers when the audit kept flags (Frenzy Charges and the like) for the boss setup
keep = [f for f in a.audit_keep.split(',') if f.strip()]
ex = det.get('extra') or {}
if keep and M.get('base') and ex.get('sustainable'):
    s0 = ex['sustainable']; base = M['base']; sheet = s0.get('sheet_dps') or base.get('sheet')
    stripped_sus, stripped_inf = s0.get('sus_dps'), s0.get('inflation_pct')
    s0['sus_dps'] = base['sus']
    if sheet and base['sus']: s0['inflation_pct'] = round((sheet / base['sus'] - 1) * 100, 1)
    for b in ex.get('bosses') or []: b['sus_dps'] = base['sus']
    WORD = {'useFrenzyCharges': 'Frenzy Charges', 'usePowerCharges': 'Power Charges', 'useEnduranceCharges': 'Endurance Charges', 'multiplierRage': 'Rage', 'bannerPlanted': 'Banner planted'}
    flags = ' and '.join(WORD.get(k, k) for k in keep if k != 'customMods') or 'chosen flags'
    w = 'Configured DPS is %s%% above the boss setup (%s kept).' % (s0['inflation_pct'], flags)
    if stripped_sus: w += ' With those stripped as well, the audit reads %s (+%s%%).' % (format(int(stripped_sus), ','), stripped_inf)
    ws = ex.get('warnings') or []
    if ws and str(ws[0]).startswith('Configured DPS'): ws[0] = w
    else: ws.insert(0, w)
    ex['warnings'] = ws; done.append('boss numbers from the boss setup (%s kept)' % flags)
    if isinstance(det.get('kpis'), dict) and s0.get('inflation_pct') is not None: det['kpis']['inflation_pct'] = s0['inflation_pct']  # the KPI tile matches the boss setup

# ---- 2. evidence on unmeasured weapon rows
prow = {r.get('upgrade'): r for r in plan.get('rows', [])}
for u in det.get('upgrades') or []:
    r = prow.get(u.get('upgrade')) or {}
    if not r.get('key') and not r.get('evidence') and re.match(r'weapon', (u.get('slot') or ''), re.I) and str(u.get('evidence', '')).startswith('PoB-measured'):
        u['evidence'] = 'poe2brain offline estimate, not measured in PoB'; done.append('evidence on ' + u['upgrade'])

# ---- 3. ascendancy notables from PoB's tree
spec = re.search(r'<Spec [^>]*? nodes="([^"]*)"', X)
specn = [int(i) for i in spec.group(1).split(',') if i] if spec else []
if T and specn:
    names = [T[str(i)]['name'] for i in specn if str(i) in T and T[str(i)].get('ascendancyName') and T[str(i)].get('isNotable') and not T[str(i)].get('isOnlyWeaponSet')]  # weapon masteries go on the set rows
    for r in (det.get('tree') or {}).get('rows', []) if isinstance(det.get('tree'), dict) else []:
        if str(r.get('label', '')).startswith('Ascendancy') and names:
            r['note'] = ', '.join(names); r['points'] = len(names); done.append('ascendancy names from the PoB tree')

# ---- 4. notables that only a weapon set's nodes reach
wsn = set()
for ids in re.findall(r'<WeaponSet\d[^>]*? nodes="([^"]*)"', X): wsn |= {int(i) for i in ids.split(',') if i}
main = set(specn) - wsn
adj = {}
for k, v in T.items():
    if isinstance(v, dict):
        for c in v.get('connections', []):
            x_, y_ = int(k), c['id']; adj.setdefault(x_, set()).add(y_); adj.setdefault(y_, set()).add(x_)
drop = set()
if adj and wsn:
    for f in ('nodes_dps', 'nodes_ehp'):
        for u in (jl(os.path.join(a.mods, f + '.json')) or {}).get('upgrades', []):
            path = set(u.get('path_node_ids') or [])
            touch = {nb for p in path for nb in adj.get(p, ()) if nb in specn and nb not in path}
            if touch and not (touch & main): drop.add(u.get('name'))
for k in ('passives_damage', 'passives_defence'):
    if isinstance(det.get(k), list):
        n0 = len(det[k]); det[k] = [p for p in det[k] if p.get('name') not in drop]
        if len(det[k]) != n0: done.append('%s: left out %d weapon-set-only notable(s)' % (k, n0 - len(det[k])))

# ---- 5. checks status
ST = {'pass': 'ok', 'good': 'ok', 'fail': 'bad', 'error': 'bad', 'warning': 'warn', 'note': 'info'}
for c in det.get('checks') or []:
    s = str(c.get('status', 'info')).lower(); c['status'] = s if s in ('ok', 'warn', 'bad', 'info') else ST.get(s, 'info')

# ---- partial refresh: keep what was not rerun
KEYS = {'skills': ['supports'], 'passives': ['passives_damage', 'passives_defence'], 'risks': ['risks'], 'bosses': ['whatif']}
kept = []
if partial and oldd:
    for sec, keys in KEYS.items():
        if sec in SEC: continue
        for k in keys:
            if k == 'whatif' and det.get(k): continue  # measured in this run: always newer than the saved one
            if oldd.get(k) not in (None, [], {}, ''): det[k] = oldd[k]; kept.append(k)
    if 'bosses' not in SEC and (oldd.get('extra') or {}).get('bosses'):
        det.setdefault('extra', {})['bosses'] = oldd['extra']['bosses']; kept.append('extra.bosses')

sa = dict(old.get('sections_at') or {})
if not sa and old.get('done_at'): sa = {s: old['done_at'] for s in ['overview'] + ALL}
for s in ['overview'] + SEC: sa[s] = NOW
AN['sections_at'] = sa

summ = jl(os.path.join(a.mods, 'run_summary.json')) or {}
try: stages = json.loads(a.stages) if a.stages.strip().startswith('{') else json.load(open(a.stages))
except Exception: stages = {}
total = None
if a.started:
    import datetime
    try: total = round(time.time() - datetime.datetime.fromisoformat(a.started.replace('Z', '+00:00')).timestamp())
    except Exception: total = None
run = {'at': NOW, 'mode': a.mode, 'sections': ['overview'] + SEC, 'slots': [s for s in a.slots.split(',') if s.strip()] or 'all',
       'seconds': total, 'stages': stages, 'modules': {k: (len(summ[k]) if isinstance(summ.get(k), list) else summ.get(k)) for k in ('ran', 'reused', 'stale', 'kept', 'failed', 'seconds', 'workers') if k in summ},
       'kept_from_last': kept, 'fixes': done}
AN['last_run'] = {'__delete__': True}  # it is runs[0]
AN['runs'] = ([run] + [r for r in (old.get('runs') or []) if isinstance(r, dict)])[:5]  # the page reads five
try:   # what the last analysis promised for the upgrades taken since, against what this one measured
    import track
    AN['track'] = track.add(old, AN, plan, T, jl(a.owned) if a.owned else None)
except Exception as e: done.append('track record skipped (%s)' % e)
try:   # what this analysis rests on beside the build, and why the plan is not the one of last time
    import moved
    det['made'] = moved.made(AN, plan); mv_ = moved.build(old, AN, plan, T)
    if mv_: det['moved'] = mv_
except Exception as e: done.append('why the plan changed skipped (%s)' % e)
try:   # what the last build could not suffer and this one can: no number of the analysis shows it
    import protect
    lp_ = protect.lost(old, AN, T)
    if lp_:
        det.setdefault('made', {})['lost'] = lp_; w_ = protect.words(lp_)
        if w_ and isinstance(AN.get('findings'), list) and w_ not in AN['findings']: AN['findings'].insert(0, w_)
except Exception as e: done.append('lost protection skipped (%s)' % e)
AN['refresh'] = {'__delete__': True}  # the request is done; the merge removes it
if isinstance(plan, dict): plan = {k: v for k, v in plan.items() if k not in ('kept', 'again')}   # both are in the detail
ps = json.dumps(plan)
if len(ps) < 80000: AN['plan'] = plan
if not det.get('rotation') and oldd.get('rotation') and old.get('code_hash') == AN.get('code_hash'): det['rotation'] = oldd['rotation']; kept.append('rotation')
if not det.get('mapping') and oldd.get('mapping') and old.get('code_hash') == AN.get('code_hash'): det['mapping'] = oldd['mapping']; kept.append('mapping')
if not det.get('waystones') and oldd.get('waystones') and old.get('code_hash') == AN.get('code_hash'): det['waystones'] = oldd['waystones']; kept.append('waystones')
if not det.get('conditions') and oldd.get('conditions') and old.get('code_hash') == AN.get('code_hash'): det['conditions'] = oldd['conditions']; kept.append('conditions')
if not det.get('live') and oldd.get('live') and old.get('code_hash') == AN.get('code_hash'): det['live'] = oldd['live']; kept.append('live')  # same build: still true
# the write is a merge, which keeps every old key the new detail lacks (old gains on rows that now mean something else): delete them
def drop_old(new, was):
    for k, v in was.items():
        if k not in new: new[k] = {'__delete__': True}
        elif isinstance(v, dict) and isinstance(new[k], dict): drop_old(new[k], v)
drop_old(det, oldd)
json.dump(D, open(a.doc, 'w', encoding='utf-8'), ensure_ascii=False)
print(json.dumps({'mode': a.mode, 'sections': run['sections'], 'kept_from_last': kept, 'fixes': done, 'seconds': total}))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import timelog
if a.mods: timelog.log(a.mods, 'result put together')
