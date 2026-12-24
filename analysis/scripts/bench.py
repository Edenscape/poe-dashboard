#!/usr/bin/env python3
"""bench.py: measures many builds at once on bench_worker.py processes that stay open (stack_plan.py and node_value.py use it).
measure(poe2, jobs, group, done): jobs = [{"x": build xml text, "kind": "audit" | "load", "keep": [flags]}]; returns the answers in
order, None where a worker could not answer (the caller measures those the old way). done(i, answer, seconds) runs after each."""
import json, os, queue, subprocess, sys, threading, time
from fresh import exe, tmp
HERE = os.path.dirname(os.path.abspath(__file__))

def measure(poe2, jobs, group='', done=None):
    P = exe(poe2); py = os.path.join(os.path.dirname(P), 'python.exe' if os.name == 'nt' else 'python'); res = [None] * len(jobs); q = queue.Queue(); lock = threading.Lock()
    for i in range(len(jobs)): q.put(i)
    n = min(int(os.environ.get('BENCH_WORKERS') or max(2, min(4, (os.cpu_count() or 2) - 1))), len(jobs))
    kw = {'creationflags': 0x08000000} if os.name == 'nt' else {}
    def one(w):
        p = None
        try:
            p = subprocess.Popen([py, '-X', 'utf8', os.path.join(HERE, 'bench_worker.py')] + (['--group', str(group)] if group else []),
                                 stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding='utf-8', **kw)
            while True:
                try: i = q.get_nowait()
                except queue.Empty: return
                j = jobs[i]; f = tmp('bench_%d_%d.xml' % (os.getpid(), i)); t = time.time()
                with open(f, 'w', encoding='utf-8', newline='\n') as o: o.write(j['x'])
                watch = threading.Timer(180, p.kill); watch.start()
                try:
                    p.stdin.write(json.dumps({'i': i, 'xml': f, 'kind': j['kind'], 'keep': j.get('keep') or [], 'shock': bool(j.get('shock'))}) + '\n'); p.stdin.flush(); line = p.stdout.readline()
                finally:
                    watch.cancel()
                    try: os.remove(f)
                    except OSError: pass
                if not line: return
                r = json.loads(line).get('r')
                if r is not None:
                    with lock:
                        res[i] = r
                        if done: done(i, r, time.time() - t)
        except Exception as e: print('worker', w, 'stopped:', repr(e)[:200], flush=True)
        finally:
            if p:
                try: p.stdin.close(); p.wait(10)
                except Exception: p.kill()
    ts = [threading.Thread(target=one, args=(w,)) for w in range(n)]
    for t in ts: t.start()
    for t in ts: t.join()
    slow = res.count(None)
    if slow: print('not answered by the open engines:', slow, flush=True)
    return res
