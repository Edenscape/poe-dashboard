#!/usr/bin/env python3
"""reweigh.py: the whole choosing again with each of our own weights moved, for a finished analysis. The app's "Check the weights".

  reweigh.py --run <work>/runs/<id> --state <file> [--only we,def]

Every analysis already says which steps lean on our own weights (sway.py), from what it measured: a floor. This runs autoplan.py's
choosing again, whole, once with today's weights and once for each weight of sway.TRY (POE2_KNOBS), so that other weights also look
for other things and measure them. It needs what autoplan.py keeps at the end of an analysis (ahead_kept.json, request_kept.json
in the run folder). Each choosing takes 20 seconds to a minute while memo.db still has the analysis's answers, longer after.

Nothing of the analysis is touched: the plans go to <run>/weights/, and plan.json, sway.json and timing.log stay as they are.
The bar for a held condition is not tried: it decides what the boss setup is, so only a whole analysis shows it.

--state: {state: running|ready|failed, done, total, stage, at, error, result}, written at least every 5 seconds while it runs.
result: {v, at, focus, safety, weights, steps, firm, same, plan: [{key, name, out: [labels]}], runs: [{kind, x, label, stay, out, in, order, seconds,
         miss, unsaid}], seconds}
         out and in are [{key, name}]; same: today's weights gave the analysis's own steps again (prices or top builds may have moved
         since); miss and unsaid: what sway.py said that did not happen, and what happened unsaid (local/tools/sway_check.py prints them)"""
import argparse, json, os, shutil, subprocess, sys, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import sway
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
def load(p, d=None):
    try: return json.load(open(p, encoding='utf-8-sig'))
    except Exception: return d

def label(kind, x):
    if kind == 'def': return 'Defence judged on EHP alone' if x == 'ehp' else 'Defence judged mostly on your weakest hit'
    return '%s counted %s' % ({'we': 'Defence', 'wm': 'Movement speed', 'wc': 'The clear estimate', 'rec': 'Life and energy shield recovery'}[kind], 'half' if x < 1 else 'double')

def tries(K, only=None):
    """the weights tried: sway.py's own list, without the ones that are zero for this focus"""
    return [(k, x) for k, x in sway.TRY if (k not in ('wm', 'wc') or K[{'wm': 2, 'wc': 3}[k]]) and (not only or k in only)]

def check(ahead, request, scripts=HERE, only=None, tick=lambda **k: None):
    """ahead, request: the two files of a finished analysis; scripts: the kit's scripts/, so that the choosing reads the prices and top
    builds the analysis did; tick(done, total, stage) as it goes. Returns the result above; raises RuntimeError when a choosing fails"""
    H, R = load(ahead), load(request)
    if not H or not R or not os.path.isdir(H.get('dir') or ''): raise RuntimeError('this analysis is no longer on this PC: run the deep analysis again first')
    D = H['dir']; out = os.path.join(D, 'weights'); shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    sys.path.insert(0, scripts) if scripts not in sys.path else None
    import knobs
    focus = R.get('focus') if R.get('focus') in knobs.FOCUS else 'both'; safety = knobs.safe(R.get('safety')); K = knobs.focus(focus, safety); T = tries(K, only); pf = os.path.join(out, 'plan.json'); T0 = time.time()
    said = {(r['kind'], r['x']): r for r in (load(os.path.join(D, 'sway.json')) or {}).get('runs') or []}
    def choose(kn):
        env = dict(os.environ, POE2_MEMO=D); env.pop('POE2_KNOBS', None)
        if kn: env['POE2_KNOBS'] = json.dumps(kn)
        r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(scripts, 'autoplan.py'), '--ahead', ahead, '--request', request, '--out', out, '--plan-only', '--plan-to', pf],
                           env=env, capture_output=True, text=True, encoding='utf-8', errors='replace', **({'creationflags': 0x08000000} if os.name == 'nt' else {}))
        p = load(pf) if r.returncode == 0 else None
        if not p: raise RuntimeError('choosing failed%s: %s' % (' with %s' % json.dumps(kn) if kn else '', (r.stdout[-300:] + r.stderr[-900:]).strip()))
        os.remove(pf); return [s['key'] for s in p['steps']], {o['key']: o.get('upgrade') or o['key'] for o in p['rows']}
    tick(done=0, total=len(T) + 1, stage='Today\'s weights'); base, names = choose(None); runs = []; gone_for = {k: [] for k in base}
    own = [s.get('key') for s in (load(os.path.join(D, 'plan.json')) or {}).get('steps') or []]
    for i, (kind, x) in enumerate(T, 1):
        lb = label(kind, x); tick(done=i, total=len(T) + 1, stage=lb); t = time.time(); got, n2 = choose(sway.env(kind, x)); names.update({k: v for k, v in n2.items() if k not in names})
        gone = [k for k in base if k not in got]; new = [k for k in got if k not in base]; s = said.get((kind, x))
        for k in gone: gone_for[k].append(lb)
        run = {'kind': kind, 'x': x, 'label': lb, 'stay': len(base) - len(gone), 'out': [{'key': k, 'name': names.get(k, k)} for k in gone], 'in': [{'key': k, 'name': names.get(k, k)} for k in new],
               'order': [k for k in got if k in base] != [k for k in base if k in got], 'seconds': round(time.time() - t)}
        if s: run['miss'] = [k for k in s['out'] if k not in gone] + [k for k in s['in'] if k not in new]; run['unsaid'] = [k for k in gone if k not in s['out']] + [k for k in new if k not in s['in']]
        runs.append(run)
    shutil.rmtree(out, ignore_errors=True)
    return {'v': 1, 'at': now(), 'focus': focus, 'safety': safety, 'weights': {'wd': K[0], 'we': K[1], 'wm': K[2], 'wc': K[3]}, 'steps': len(base), 'firm': len([k for k in base if not gone_for[k]]), 'same': base == own,
            'plan': [{'key': k, 'name': names.get(k, k), 'out': gone_for[k]} for k in base], 'runs': runs, 'seconds': round(time.time() - T0)}

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--run', required=True); ap.add_argument('--state', required=True); ap.add_argument('--only'); A = ap.parse_args()
    S = {'state': 'running', 'done': 0, 'total': 0, 'stage': 'Getting ready', 'started_at': now(), 'pid': os.getpid()}; lock = threading.Lock(); OUT = os.path.abspath(A.state)
    def save(**k):
        with lock:
            S.update(k); S['at'] = now(); os.makedirs(os.path.dirname(OUT), exist_ok=True)
            with open(OUT + '.part', 'w', encoding='utf-8') as o: json.dump(S, o, ensure_ascii=False)
            for i in range(20):   # Windows refuses to replace a file someone is reading
                try: os.replace(OUT + '.part', OUT); return
                except PermissionError: time.sleep(0.05)
    def beat():
        while S['state'] == 'running': time.sleep(5); save() if S['state'] == 'running' else None
    save(); threading.Thread(target=beat, daemon=True).start(); run = os.path.abspath(A.run)
    try: res = check(os.path.join(run, 'ahead_kept.json'), os.path.join(run, 'request_kept.json'), HERE, A.only.split(',') if A.only else None, save); save(state='ready', stage='Done', done=S['total'], result=res)
    except Exception as x: save(state='failed', error=(str(x) if isinstance(x, RuntimeError) else '%s: %s' % (type(x).__name__, x))[-900:]); sys.exit(1)
