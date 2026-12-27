#!/usr/bin/env python3
"""par_run.py <workers> <seconds> <slot>=<xml>|- <group> <script> <args...>

Runs a kit script (whatif.py, live.py) unchanged, with its poe2 calls answered by several Path of Building processes at once.
The script runs in passes: in each pass every poe2 call it makes is answered from what is already measured, and the ones
not measured yet are recorded; those are then measured in parallel, and the script runs again, until a pass needs nothing
new. The last pass writes the script's output as usual. <slot>=<xml>: the build each worker loads into that slot first (what
whatif.py expects to find there); - when the script loads its own builds. Must run with poe2brain's own Python (it calls
poe2brain directly). With POE2_MEMO set, answers are kept between runs (memo.py) and only new questions are measured.
Prints one line per pass and COMPLETE at the end. Works on Windows, macOS and Linux.
(Written during a real analysis on Windows on 23 Dec 2026, where it cut the what-ifs from about 20 minutes to under 2.)"""
import contextlib, io, multiprocessing as mp, os, runpy, subprocess, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from memo import Memo, build_id
from progress import Job

def work(sock, inq, outq):
    os.environ.update(POE2BRAIN_POB_SOCKET=sock, POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')
    from poe2brain.cli import main
    while True:
        k = inq.get()
        if k is None: return
        o = io.StringIO(); rc = 0; sys.argv = ['poe2'] + list(k)
        try:
            with contextlib.redirect_stdout(o), contextlib.redirect_stderr(io.StringIO()): main()
        except SystemExit as e: rc = e.code if isinstance(e.code, int) else (1 if e.code else 0)
        except BaseException as e: rc = 99; o.write('ERR ' + repr(e)[:300])
        outq.put((k, o.getvalue(), rc))

def is_poe2(c):
    b = os.path.basename(str(c)).lower()
    return b in ('poe2', 'poe2.exe')

if __name__ == '__main__':
    N, LIM, pre, group, script = int(sys.argv[1]), float(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]; args = sys.argv[5:]
    T0 = time.time(); real = subprocess.run; tmp = tempfile.gettempdir(); D = []; S = []
    env = dict(os.environ, POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1', POE2_WHOLE_ONLY='1')
    kw = {'creationflags': 0x08000000} if os.name == 'nt' else {}
    for w in range(N):
        s = os.path.join(tmp, 'par-%d-%d' % (os.getpid(), w) + ('.tcp.json' if os.name == 'nt' else '.sock')); S.append(s)
        D.append(subprocess.Popen([sys.executable, '-m', 'poe2brain.pob.daemon', '--socket', s, '--pid-file', s + '.pid', '--idle-timeout', '600'],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env, **kw))
    while time.time() - T0 < 60 and not all(map(os.path.exists, S)): time.sleep(.3)
    out = mp.Queue(); own = [mp.Queue() for _ in S]; C = {}
    job = Job(os.path.basename(script)[:-3] + ('+plan' if '--upgrades' in args else ''), boot=8)
    memo = Memo(sys.executable); ctx = {}   # ctx: slot -> which build it holds
    def holds(slot, xml, g): ctx[slot] = build_id(open(xml, encoding='utf-8', errors='replace').read(), g)
    def mkey(k):   # only questions about a build we know, and only ones that leave the build as it is
        sl = k[k.index('--slot') + 1] if '--slot' in k else None
        return memo.key('par', ctx[sl], [a for a in k if a != sl]) if sl in ctx and k[1:2] and k[1] in ('what-if', 'supports', 'spirit') and '--apply' not in k else None

    def pool(keys, bcast=False):
        n = 0
        if bcast:
            for q in own:
                for k in keys: q.put(k); n += 1
        else:
            for i, k in enumerate(keys): own[i % N].put(k); n += 1
        for _ in range(n):
            k, o, rc = out.get(timeout=300)
            if bcast and rc: print('LOAD FAILED', rc, o[:300], flush=True)
            C[k] = (o, rc)

    P = [mp.Process(target=work, args=(s, q, out), daemon=True) for s, q in zip(S, own)]
    for p in P: p.start()
    try:
        if pre != '-':
            sl, x = pre.split('=', 1); holds(sl, x, group)
            pool([('pob', 'load', x, '--slot', sl, '--skill-group', str(group), '--json', '--full')], True)
        miss = {}
        def fake(cmd, *a, **k):
            if not is_poe2(cmd[0]): return real(cmd, *a, **k)
            key = tuple(map(str, cmd[1:]))
            if 'load' in key[:2]:   # a load goes to every worker, once per slot
                g = ('load', key[key.index('--slot') + 1])
                if g not in C:
                    pool([key], True); C[g] = C[key]
                    holds(g[1], key[2], key[key.index('--skill-group') + 1] if '--skill-group' in key else '')
                key = g
            if key not in C:
                mk = mkey(key); v = memo.get(mk) if mk else None
                if v is not None: C[key] = (v, 0)
            if key not in C: miss[key] = 1; return subprocess.CompletedProcess(cmd, 75, '', '')   # 75: not measured yet (whatif.py waits with what depends on it)
            return subprocess.CompletedProcess(cmd, C[key][1], C[key][0], '')
        subprocess.run = fake
        sys.path.insert(0, os.path.dirname(os.path.abspath(script)))
        for ps in range(24):
            miss.clear(); sys.argv = list(args)
            with contextlib.redirect_stdout(io.StringIO()) as so:
                try: runpy.run_path(script, run_name='__main__'); e = None
                except SystemExit as x: e = x.code
            m = list(miss); job.show(sum(1 for k in C if 'load' not in k[:2]), 1); print('pass', ps, 'calls to make', len(m), 'exit', e, 't', round(time.time() - T0), flush=True)
            if not m:
                job.end(len(C) - sum(1 for k in C if 'load' in k[:2])); print(so.getvalue()[-600:]); print('reused %d from earlier runs' % memo.hits); print('COMPLETE', flush=True)
                if e not in (None, 0): sys.exit(e if isinstance(e, int) else 1)
                break
            t = time.time()
            for i in range(0, len(m), 40):
                t1 = time.time(); pool(m[i:i + 40]); job.step(len(m[i:i + 40]), time.time() - t1); job.show(sum(1 for k in C if 'load' not in k[:2])); memo.put([(mkey(k), C[k][0]) for k in m[i:i + 40] if not C[k][1] and mkey(k)])
                if time.time() - T0 > LIM: print('OUT OF TIME', i, len(m), flush=True); sys.exit(3)
            bad = [k for k in m if C[k][1]]
            print('   %.2fs a call, failed %d' % ((time.time() - t) / len(m), len(bad)), flush=True)
        else:
            print('NOT COMPLETE after 24 passes', flush=True); sys.exit(4)
    finally:
        for p in P: p.terminate()
        for d in D: d.terminate()
        for s in S:
            for f in (s, s + '.pid'):
                try: os.remove(f)
                except OSError: pass
