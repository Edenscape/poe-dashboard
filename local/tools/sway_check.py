#!/usr/bin/env python3
"""sway_check.py <folder of a finished analysis: ahead.json and request.json> [--kit <the kit the analysis ran from>] [--only we,def]
How far the plan really moves when our own weights do, against what the analysis said about it.

The analysis works that out from the gains it measured (analysis/scripts/sway.py) and writes <run>/sway.json. This tool runs the
whole choosing again (autoplan.py --plan-only, about a minute each once memo.db has the answers) with each weight of sway.TRY set
through POE2_KNOBS, and prints which steps left the plan, which came in, and whether sway.py had said so. The plan the analysis
made is put back afterwards. --kit: the folder with scripts/ and the data files beside it (the app's claude-kit), so that the
choosing reads the same prices and top builds as the analysis did; without it, this repository's analysis/. Not part of a release: run it after a change to knobs.py, sway.py or how autoplan.py picks.
The bar for a held condition is not here: it decides what the boss setup is, so only a whole analysis with POE2_KNOBS={"bar": ...}
shows it."""
import json, os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); S = os.path.join(HERE, '..', '..', 'analysis', 'scripts')
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
A = os.path.abspath(sys.argv[1]); only = arg('--only').split(',') if arg('--only') else None
if arg('--kit'): S = os.path.join(os.path.abspath(arg('--kit')), 'scripts')
H = json.load(open(os.path.join(A, 'ahead.json'), encoding='utf-8')); D = H['dir']; pf = os.path.join(D, 'plan.json'); sf = os.path.join(D, 'sway.json')
def choose(knobs):
    env = dict(os.environ, POE2_MEMO=D); env.pop('POE2_KNOBS', None)
    if knobs: env['POE2_KNOBS'] = json.dumps(knobs)
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(S, 'autoplan.py'), '--ahead', os.path.join(A, 'ahead.json'), '--request', os.path.join(A, 'request.json'), '--out', A, '--plan-only'], env=env, capture_output=True, text=True)
    if r.returncode: sys.exit('choosing failed with %s: %s' % (knobs, (r.stdout[-300:] + r.stderr[-900:]).strip()))
    p = json.load(open(pf, encoding='utf-8')); return [s['key'] for s in p['steps']], {o['key']: o.get('upgrade') or o['key'] for o in p['rows']}
keep = {f: f + '.before' for f in (pf, sf) if os.path.exists(f)}
for f, b in keep.items(): shutil.copy(f, b)
try:
    base, names = choose(None); said = json.load(open(sf, encoding='utf-8')); nm = lambda k: names.get(k, k)[:44]
    print('%d steps today; sway.py: %d would be none for some weight %s, tried in their place %s' % (len(base), len(said['close']), [c['key'] for c in said['close']], [c['key'] for c in said['swaps']]))
    wrong = 0; moved_ = set()
    for run in said['runs']:
        if only and run['kind'] not in only: continue
        got, n2 = choose(run['knobs']); names.update(n2); gone = [k for k in base if k not in got]; new = [k for k in got if k not in base]
        order = [k for k in got if k in base] != [k for k in base if k in got]; moved_ |= set(gone) | set(new)
        miss = [k for k in run['out'] if k not in gone] + [k for k in run['in'] if k not in new]   # said to move, and it did not
        unsaid = [k for k in gone if k not in run['out']] + [k for k in new if k not in run['in']]   # moved, and nothing said so
        wrong += bool(miss or unsaid)
        print('%-4s %-5s  %2d of %2d stay%s%s%s' % (run['kind'], run['x'], len(base) - len(gone), len(base), ', out: ' + '; '.join(map(nm, gone)) if gone else '', ', in: ' + '; '.join(map(nm, new)) if new else '', ', order changed' if order else ''))
        if miss: print('      said, and did not happen: ' + '; '.join(map(nm, miss)))
        if unsaid: print('      happened, and was not said: ' + '; '.join(map(nm, unsaid)))
    print('%d of %d steps are in the plan whatever the weight; sway.py and the whole run disagree for %d of the weights tried' % (len([k for k in base if k not in moved_]), len(base), wrong))
finally:
    for f, b in keep.items(): shutil.move(b, f)
