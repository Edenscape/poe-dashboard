#!/usr/bin/env python3
"""measure_all.py: SKILL.md steps 6 and 7 in one command, once plan.json is written.

  measure_all.py --poe2 <poe2> --xml <build.xml> --tree <tree.json> --group <N> --plan plan.json --out-dir <run dir>
                 [--config-json @config.json] [--code-file code.txt] [--configopts configopts.json]
                 [--spec spec.json] [--presets presets.json] [--audit-keep useFrenzyCharges,multiplierRage]
                 [--nv-ids 2397,23888 [--nv-counts top_counts.json] [--nv-top-n 38]] [--only stack,whatif,live,nodes] [--jobs N]

Runs, side by side, each on its own Path of Building process (poe2brain's daemon answers one request at a time, so jobs
that share one wait for each other and can stall):
  stack   stack_plan.py               -> measured.json   the plan, stacked, on the boss setup
  whatif  mkups.py (with --spec), fresh.py, whatif.py -> whatif.json   config what-ifs (needs --configopts)
  live    live.py                     -> live.json       what each part is worth, for the page's live figures
  nodes   node_value.py (with --nv-ids) -> node_value.json  what giving up those passives costs
At most --jobs at once (default: cores - 1, at most 4). Logs are <job>.log in the run dir. Prints one JSON line per job as it
finishes and a summary last. Do not start other measuring while it runs, and do not write your own scripts for these steps:
when one job fails, fix its input and run it again with --only. Answers are kept (memo.py): after a change to the plan only what
changed is measured. Works on Windows, macOS and Linux."""
import argparse, json, os, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fresh import exe
import timelog
from progress import read, write

ap = argparse.ArgumentParser()
for k in ('--poe2', '--xml', '--tree', '--group', '--plan', '--out-dir'): ap.add_argument(k, required=True)
for k in ('--config-json', '--code-file', '--configopts', '--spec', '--presets', '--audit-keep', '--nv-ids', '--nv-counts', '--only'): ap.add_argument(k)
ap.add_argument('--nv-top-n', type=int, default=0); ap.add_argument('--jobs', type=int, default=0)
ap.add_argument('--par', type=int, default=-1)  # Path of Building processes for the what-ifs and live figures (default: from the cores)
A = ap.parse_args()
P = exe(A.poe2); D = os.path.abspath(A.out_dir); os.makedirs(D, exist_ok=True)
PBDIR = A.poe2 if os.path.isdir(A.poe2) else os.path.dirname(os.path.dirname(os.path.dirname(P)))  # <poe2brain>/.venv/<bin>/poe2
PY = os.path.join(os.path.dirname(P), 'python.exe' if os.name == 'nt' else 'python')
ME = [sys.executable, '-X', 'utf8']
BASE = dict(os.environ, POE2_MEMO=D); T0 = time.time()
if A.audit_keep: BASE['POE2BRAIN_AUDIT_KEEP'] = A.audit_keep
cfg = ['--config-json', A.config_json] if A.config_json else []

CORES = os.cpu_count() or 2
PAR = A.par if A.par >= 0 else max(2, min(3, CORES - 1))   # in-process calls are far quicker even on 2 cores; 0: the plain scripts
def par(n, pre, script):  # par_run.py: one script's Path of Building calls spread over n processes of its own
    return [PY, '-X', 'utf8', os.path.join(HERE, 'par_run.py'), str(n), '1400', pre, str(A.group), os.path.join(HERE, script)]
def via(script):  # stack_plan.py and node_value.py spend their time loading builds (par_run.py does not speed them up)
    return [*ME, os.path.join(HERE, script)]
def job_stack(env):
    return [via('stack_plan.py') + [ '--poe2', P, '--xml', A.xml, '--plan', A.plan, '--out', os.path.join(D, 'measured.json'), '--tree', A.tree]], 1200
def job_whatif(env):
    steps = []
    ups = os.path.join(D, 'upgrades.json')
    if A.spec: steps.append([*ME, os.path.join(HERE, 'mkups.py'), A.xml, A.spec, ups])
    if PAR >= 2 and os.path.exists(PY): head = par(PAR, 'wif=' + os.path.abspath(A.xml), 'whatif.py')
    else: steps.append([*ME, os.path.join(HERE, 'fresh.py'), P, A.xml, 'wif', str(A.group)]); head = [*ME, os.path.join(HERE, 'whatif.py')]
    w = head + ['--poe2', PBDIR, '--slot', 'wif', '--build', A.xml, '--configopts', A.configopts, '--out', os.path.join(D, 'whatif.json')] + cfg
    if A.code_file: w += ['--code-file', A.code_file]
    if A.spec or os.path.exists(ups): w += ['--upgrades', ups]
    if A.presets: w += ['--presets', A.presets]
    steps.append(w)
    return steps, 1500
def job_live(env):
    head = par(max(2, PAR - 1), '-', 'live.py') if PAR >= 2 and os.path.exists(PY) else [*ME, os.path.join(HERE, 'live.py')]
    return [head + [ '--poe2', P, '--xml', A.xml, '--tree', A.tree, '--group', str(A.group), '--plan', A.plan, '--out', os.path.join(D, 'live.json')]], 900
def job_nodes(env):
    n = via('node_value.py') + ['--poe2', P, '--xml', A.xml, '--tree', A.tree, '--group', str(A.group), '--ids', A.nv_ids, '--out', os.path.join(D, 'node_value.json')]
    if A.nv_counts: n += ['--counts', A.nv_counts, '--top-n', str(A.nv_top_n)]
    return [n], 900
JOBS = {'stack': job_stack, 'whatif': job_whatif, 'live': job_live, 'nodes': job_nodes}
want = [j.strip() for j in (A.only or 'stack,whatif,live,nodes').split(',') if j.strip()]
if 'whatif' in want and not A.configopts: want.remove('whatif'); print(json.dumps({'job': 'whatif', 'ok': False, 'skipped': 'no --configopts'}), flush=True)
if 'nodes' in want and not A.nv_ids: want.remove('nodes')
nw = A.jobs or max(1, min(4, (os.cpu_count() or 2) - 1)); nw = max(1, min(nw, len(want) or 1))

# one Path of Building process per worker, as run_modules.py does
DAEMONS, ENVS = [], []
def sock(w): return os.path.join(tempfile.gettempdir(), 'p2b-ma-%d-%d' % (os.getpid(), w) + ('.tcp.json' if os.name == 'nt' else '.sock'))
if os.path.exists(PY):
    for w in range(nw):
        sp = sock(w); kw = {'creationflags': 0x08000000} if os.name == 'nt' else {}
        try:
            DAEMONS.append(subprocess.Popen([PY, '-m', 'poe2brain.pob.daemon', '--socket', sp, '--pid-file', sp + '.pid', '--idle-timeout', '900'],
                                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=BASE, **kw))
            ENVS.append(dict(BASE, POE2BRAIN_POB_SOCKET=sp))
        except Exception: break
    t = time.time()
    while time.time() - t < 60 and not all(os.path.exists(e['POE2BRAIN_POB_SOCKET']) for e in ENVS): time.sleep(0.5)
    ENVS = [e for e in ENVS if os.path.exists(e['POE2BRAIN_POB_SOCKET'])]
if not ENVS: ENVS = [BASE]
free = list(range(len(ENVS))); lock = threading.Lock(); done = {}

def head_start():   # ahead.py may still be measuring the same what-ifs and live figures: let it finish rather than do them twice
    f = os.path.join(D, 'behind'); t = time.time()
    while time.time() - t < 900:
        try:
            if time.time() - os.path.getmtime(f) > 20: return
        except OSError: return
        time.sleep(1)
# ---- how long is left, for the dashboard: each job's own count where it has one, else its last run's time
LAST = read(os.path.join(D, 'jobs.json')) or {}; USUAL = {'whatif': 160, 'live': 70, 'stack': 110, 'nodes': 100, 'whatif@warm': 55, 'live@warm': 10}; went = {}; ticking = [1]
try: WARM = os.path.exists(os.path.join(D, 'behind')) or time.time() - os.path.getmtime(os.path.join(D, 'behind.log')) < 7200   # ahead.py's head start: only the plan's own part is left
except OSError: WARM = False
def key(j): return j + '@warm' if WARM and j in ('whatif', 'live') else j
def left_of(j):
    if j in done: return 0
    t = went.get(j); usual = LAST.get(key(j)) or USUAL[key(j)]
    if t is None: return usual
    p = read(os.path.join(D, 'prog_%s.json' % j)); now = time.time()
    if p and p['at'] >= t: return max(2, p['left'] - (now - p['at']))
    return max(usual - (now - t), .15 * usual)
def tick():
    while ticking:
        L = [left_of(j) for j in want]; wait = 0
        if os.path.exists(os.path.join(D, 'behind')):   # the head start is still running: those two jobs come after it
            for j in ('whatif', 'live'):
                p = read(os.path.join(D, 'prog_%s.json' % j)); wait += max(0, p['left'] - (time.time() - p['at'])) if p else USUAL[j]
        left = max(sum(L) / nw, max([l + (wait if j in ('whatif', 'live') and j not in went else 0) for j, l in zip(want, L)] or [0]))
        write(os.path.join(D, 'measuring.json'), {'started': T0, 'at': time.time(), 'left': round(left, 1), 'full': 'whatif' in want}); time.sleep(2)
def run(name):
    if name in ('whatif', 'live'): head_start()
    with lock: w = free.pop()
    env = ENVS[w]; t = went[name] = time.time(); log = os.path.join(D, name + '.log'); ok = True; why = ''
    try:
        steps, to = JOBS[name](env)
        with open(log, 'w', encoding='utf-8') as f:
            for cmd in steps:
                f.write('$ ' + ' '.join(os.path.basename(c) if i < 3 else c for i, c in enumerate(cmd)) + '\n'); f.flush()
                left = max(30, to - (time.time() - t))
                try: p = subprocess.run(cmd, stdout=f, stderr=subprocess.STDOUT, env=env, timeout=left, cwd=D)
                except subprocess.TimeoutExpired: ok, why = False, 'timed out after %ds' % to; break
                if p.returncode != 0: ok, why = False, 'exit %d' % p.returncode; break
    finally:
        with lock: free.append(w)
    r = {'job': name, 'ok': ok, 'seconds': round(time.time() - t)}
    if not ok:
        try: r['tail'] = open(log, encoding='utf-8', errors='replace').read()[-600:]
        except OSError: pass
        r['why'] = why
    with lock: done[name] = r; print(json.dumps(r), flush=True)

try:
    # the longest first, so a short job never waits behind it on the last worker
    order = [j for j in ('whatif', 'stack', 'live', 'nodes') if j in want]
    if os.path.exists(os.path.join(D, 'behind')): order.sort(key=lambda j: j in ('whatif', 'live'))   # those two wait for the head start
    threading.Thread(target=tick, daemon=True).start()
    with ThreadPoolExecutor(len(ENVS)) as ex: list(ex.map(run, order))
finally:
    ticking.clear()
    LAST.update({key(k): max(3, v['seconds']) for k, v in done.items() if v['ok']}); write(os.path.join(D, 'jobs.json'), LAST)
    for d in DAEMONS:
        try: d.terminate(); d.wait(10)
        except Exception: pass
    for e in ENVS:
        s = e.get('POE2BRAIN_POB_SOCKET')
        for f in (s, (s or '') + '.pid'):
            try:
                if f: os.remove(f)
            except OSError: pass
print(json.dumps({'summary': True, 'workers': len(ENVS), 'ok': [k for k, v in done.items() if v['ok']], 'failed': [k for k, v in done.items() if not v['ok']],
                  'seconds': round(max([v['seconds'] for v in done.values()] or [0]))}), flush=True)
timelog.log(D, 'measuring the plan', time.time() - T0, ', '.join('%s %s%s' % (k, timelog.mmss(v['seconds']), '' if v['ok'] else ' FAILED') for k, v in done.items()))
try: time.sleep(.1); os.remove(os.path.join(D, 'measuring.json'))
except OSError: pass
