#!/usr/bin/env python3
"""sway_check.py <folder of a finished analysis: ahead.json and request.json> [--kit <the kit the analysis ran from>] [--only we,def]
How far the plan really moves when our own weights do, against what the analysis said about it.

The analysis works that out from the gains it measured (analysis/scripts/sway.py) and writes <run>/sway.json. This tool runs the
whole choosing again with each weight of sway.TRY (analysis/scripts/reweigh.py, which is also the app's "Check the weights": about a
minute each once memo.db has the answers) and prints which steps left the plan, which came in, and whether sway.py had said so.
The analysis's own plan is not touched. --kit: the folder with scripts/ and the data files beside it (the app's claude-kit), so that the
choosing reads the same prices and top builds as the analysis did; without it, this repository's analysis/. A folder the app has
cleared (ahead.json is gone once the result is loaded): pass the run folder, it keeps ahead_kept.json and request_kept.json.
Not part of a release: run it after a change to knobs.py, sway.py or how autoplan.py picks.
The bar for a held condition is not here: it decides what the boss setup is, so only a whole analysis with POE2_KNOBS={"bar": ...}
shows it."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); S = os.path.join(HERE, '..', '..', 'analysis', 'scripts')
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
A = os.path.abspath(sys.argv[1]); only = arg('--only').split(',') if arg('--only') else None
if arg('--kit'): S = os.path.join(os.path.abspath(arg('--kit')), 'scripts')
S = os.path.abspath(S); sys.path.insert(0, S); import reweigh
f = lambda n: next(p for p in (os.path.join(A, n + '.json'), os.path.join(A, n + '_kept.json')) if os.path.exists(p))
D = json.load(open(f('ahead'), encoding='utf-8'))['dir']; said = json.load(open(os.path.join(D, 'sway.json'), encoding='utf-8'))
try: R = reweigh.check(f('ahead'), f('request'), S, only, lambda **k: print('  %(done)d of %(total)d: %(stage)s' % k, file=sys.stderr, flush=True))
except RuntimeError as x: sys.exit(str(x))
nm = lambda L: '; '.join(o['name'][:44] for o in L); names = {o['key']: o['name'] for r in R['runs'] for o in r['out'] + r['in']}; kn = lambda L: '; '.join(names.get(k, k)[:44] for k in L)
print('%d steps today%s; sway.py: %d would be none for some weight %s, tried in their place %s' % (R['steps'], '' if R['same'] else ' (not the steps the analysis chose: prices or top builds moved since)', len(said['close']), [c['key'] for c in said['close']], [c['key'] for c in said['swaps']]))
wrong = 0
for r in R['runs']:
    wrong += bool(r.get('miss') or r.get('unsaid'))
    print('%-4s %-5s  %2d of %2d stay%s%s%s' % (r['kind'], r['x'], r['stay'], R['steps'], ', out: ' + nm(r['out']) if r['out'] else '', ', in: ' + nm(r['in']) if r['in'] else '', ', order changed' if r['order'] else ''))
    if r.get('miss'): print('      said, and did not happen: ' + kn(r['miss']))
    if r.get('unsaid'): print('      happened, and was not said: ' + kn(r['unsaid']))
print('%d of %d steps are in the plan whatever the weight; sway.py and the whole run disagree for %d of the weights tried (%d:%02d)' % (R['firm'], R['steps'], wrong, R['seconds'] // 60, R['seconds'] % 60))
