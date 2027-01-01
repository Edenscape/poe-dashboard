#!/usr/bin/env python3
"""live_run.py: runs the Windows app's own analysis for a character of the live dashboard, so both give the same answer by construction.

  live_run.py --kit <claude-kit made by local/build_download.py> --doc <file of db_get data..., as_file> --id <main | character id>
              --budget <div> --focus map|boss|both [--safety glass|even|tank] [--trade yes|none] [--mode full|smart]
              [--settings <file of db_get data/users/<id>/settings, as_file>] --out <folder>
Writes <out>/request.json, runs the kit's ahead.py on it (10 to 15 minutes on two cores; run it in the background) and then
<out>/merge.json: the fields to write with db_write_files, op "update", with the document's current version. It never writes to the dashboard."""
import argparse, json, os, subprocess, sys, time
ap = argparse.ArgumentParser()
for a in ('kit', 'doc', 'id', 'focus', 'out'): ap.add_argument('--' + a, required=True)
ap.add_argument('--budget', default='0')   # not needed with --trade none
ap.add_argument('--settings'); ap.add_argument('--mode', default='full'); ap.add_argument('--safety', default='even', choices=['glass', 'even', 'tank']); ap.add_argument('--trade', default='yes', choices=['yes', 'none']); A = ap.parse_args()
def doc(p):
    for l in open(p, encoding='utf-8-sig'):
        if l.lstrip().startswith('{'):
            d = json.loads(l)
            if isinstance(d.get('data'), dict) and d['data'].get('code'): return d['data']
            if d.get('code'): return d
    sys.exit('no character with a build code in ' + p)
D = doc(A.doc); a = D.get('analysis') or {}; a = (a.get('deep_prev') or {}) if a.get('basic') else a; det = a.get('detail') or {}
os.makedirs(A.out, exist_ok=True); W = lambda n, d: json.dump(d, open(os.path.join(A.out, n), 'w', encoding='utf-8'), ensure_ascii=False)
prev = {k: a.get(k) for k in ('by', 'plan', 'code_analysed', 'config_hash', 'budget_used', 'sections_at', 'tree_marks', 'followed', 'focus', 'safety')}
def ticks():
    """what the player ticked as done, from the settings: (rank and name, name). Only settles a rare whose lines do not say which upgrade it was (followed.py)"""
    if not A.settings: return {}, set()
    for l in open(A.settings, encoding='utf-8-sig'):
        if l.lstrip().startswith('{'):
            d = json.loads(l); d = d['data'] if isinstance(d.get('data'), dict) else d; c = (d.get('chars') or {}).get(A.id) or {}
            if c: return c.get('done') or {}, {g for g in c.get('got') or [] if isinstance(g, str)}
    return {}, set()
DN, GOT = ticks(); got = lambda u: bool(DN.get('%s:%s' % (u.get('rank'), str(u.get('upgrade') or '')[:60]))) or ' '.join(str(u.get('upgrade') or '').lower().split())[:160] in GOT
prev.update(runs=a.get('runs') or [], track=a.get('track') or [], made=det.get('made'), conditions=det.get('conditions') or [], was={'done_at': a.get('done_at'), 'kpis': det.get('kpis'),
            'upgrades': [dict({k: u.get(k) for k in ('rank', 'upgrade', 'slot', 'cost', 'gain_dps', 'gain_ehp', 'nodes', 'range')}, step='stacked in plan order' in str(u.get('evidence')), done=got(u)) for u in det.get('upgrades') or []]})
W('request.json', {'kind': 'poe2-dashboard-request', 'format': 1, 'dashboard_version': 'live', 'made_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'id': 'live-' + A.id, 'name': D.get('name'),
    'cls': D.get('cls'), 'asc': D.get('asc'), 'level': D.get('level'), 'main_skill': D.get('main_pick') or '', 'main_skill_last': D.get('main_skill') or '', 'code': D['code'], 'config_json': D.get('config_json'),
    'buffs_off': D.get('buffs_off') or [], 'tree_marks': D.get('tree_marks'), 'budget_div': float(A.budget) or None, 'focus': A.focus, 'safety': A.safety, 'trade': A.trade, 'mode': A.mode, 'by': 'app', 'previous': prev if a else None})
for n_ in ('result.json', 'merge.json', 'progress.json', 'ahead.json'):   # what an earlier run left in the same folder: a run that failed was read as done, with the old result (1 Jan 2027)
    if os.path.exists(os.path.join(A.out, n_)): os.remove(os.path.join(A.out, n_))
uv = [sys.executable, '-X', 'utf8']
r = subprocess.run(uv + [os.path.join(A.kit, 'scripts', 'ahead.py'), '--request', os.path.join(A.out, 'request.json')])
f = os.path.join(A.out, 'result.json')
if not os.path.exists(f): sys.exit('no result, so there is nothing to write: read %s (%s)' % (os.path.join(A.out, 'ahead.json'), r.returncode))
R = json.load(open(f, encoding='utf-8')); N = dict(R['analysis'], status='done', requested_at=None, progress=None, basic=False)
def drop_old(new, was):   # the write merges, which keeps every old key the new result lacks: the last run's passives stayed on rows that are now gear (29 Dec 2026, as in finish.py)
    for k, v in was.items():
        if k not in new: new[k] = {'__delete__': True}
        elif isinstance(v, dict) and isinstance(new[k], dict): drop_old(new[k], v)
if isinstance(N.get('detail'), dict): drop_old(N['detail'], (D.get('analysis') or {}).get('detail') or {})
M = {'analysis': N}
if R.get('main_skill'): M['main_skill'] = R['main_skill']
if isinstance(R.get('config_json'), str) and R['config_json']: M['config_json'] = R['config_json']
W('merge.json', M); n = len(json.dumps(dict(D, **M), ensure_ascii=False, separators=(',', ':')).encode())   # the limit is counted without white space
print(json.dumps({'headline': N.get('headline'), 'rows': len(N['detail']['upgrades']), 'bytes_of_document': n, 'fits': n < 262144, 'merge': os.path.join(A.out, 'merge.json')}, ensure_ascii=False, indent=1))
