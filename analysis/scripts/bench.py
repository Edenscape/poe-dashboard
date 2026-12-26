#!/usr/bin/env python3
"""bench.py: measures many builds at once on bench_worker.py processes that stay open (stack_plan.py and node_value.py use it).
measure(poe2, jobs, group, done): jobs = [{"x": build xml text, "kind": "audit" | "load", "keep": [flags]}]; returns the answers in
order, None where a worker could not answer (the caller measures those the old way). done(i, answer, seconds) runs after each.

Starting Path of Building takes 5 to 7 seconds, and autoplan.py measures in many small batches, each its own process. So it keeps one
set of workers open for the whole analysis:  bench.py --serve <poe2> [--warm <build.xml> --group 7]  prints one JSON line {"port", "key", "n"},
and measure() uses it wherever BENCH_POOL holds that line. It ends by itself when its stdin closes, so it never outlives the analysis.
Without it, or if it stops, measure() starts its own workers as before."""
import json, os, queue, subprocess, sys, threading, time
from fresh import exe, tmp
import cores
HERE = os.path.dirname(os.path.abspath(__file__))
many = lambda: int(os.environ.get('BENCH_WORKERS') or cores.workers())

class Pool:
    """Workers that take jobs from one queue. A worker that dies is started again for its next job."""
    def __init__(self, poe2, n, warm=None, group=''):
        P = exe(poe2); self.py = os.path.join(os.path.dirname(P), 'python.exe' if os.name == 'nt' else 'python'); self.q = queue.Queue(); self.n = n; self.procs = [None] * n; self.shut = False
        self.warm = (warm, group); self.ts = [threading.Thread(target=self.one, args=(w,), daemon=True) for w in range(n)]
        for t in self.ts: t.start()
    def start(self, w):
        kw = {'creationflags': 0x08000000} if os.name == 'nt' else {}
        p = self.procs[w] = subprocess.Popen([self.py, '-X', 'utf8', os.path.join(HERE, 'bench_worker.py')], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding='utf-8', **kw)
        return p
    def ask(self, p, msg):
        watch = threading.Timer(180, p.kill); watch.start()
        try: p.stdin.write(json.dumps(msg) + '\n'); p.stdin.flush(); line = p.stdout.readline()
        finally: watch.cancel()
        return json.loads(line) if line else None
    def one(self, w):
        p = None
        if self.warm[0]:   # the engine is up before the first question comes
            try: p = self.start(w); self.ask(p, {'i': -1, 'xml': self.warm[0], 'kind': 'load', 'group': self.warm[1]})
            except Exception: p = None
        while True:
            job = self.q.get()
            if job is None: break
            i, j, group, back = job; f = tmp('bench_%d_%d_%d.xml' % (os.getpid(), w, i)); t = time.time(); r = None
            try:
                if p is None or p.poll() is not None: p = self.start(w)
                with open(f, 'w', encoding='utf-8', newline='\n') as o: o.write(j['x'])
                a = self.ask(p, {'i': i, 'xml': f, 'kind': j['kind'], 'keep': j.get('keep') or [], 'shock': bool(j.get('shock')), 'group': group, 'lines': j.get('lines')})
                if a is None: p = None
                else: r = a.get('r')
            except Exception as e: print('worker', w, 'stopped:', repr(e)[:200], file=sys.stderr, flush=True); p = None
            finally:
                try: os.remove(f)
                except OSError: pass
            back.put((i, r, time.time() - t))
        if p:
            try: p.stdin.close(); p.wait(10)
            except Exception: p.kill()
    def run(self, jobs, group):
        back = queue.Queue()
        for i, j in enumerate(jobs): self.q.put((i, j, group, back))
        for _ in jobs: yield back.get()
    def close(self):
        for _ in self.ts: self.q.put(None)
        for t in self.ts: t.join(15)
    def kill(self):
        for p in self.procs:
            try: p and p.kill()
            except OSError: pass

def shared(jobs, group):
    """the answers of the workers autoplan.py keeps open"""
    from multiprocessing.connection import Client
    b = json.loads(os.environ['BENCH_POOL'])
    with Client(('127.0.0.1', b['port']), authkey=bytes.fromhex(b['key'])) as c:
        c.send_bytes(json.dumps([jobs, group]).encode())
        for _ in jobs: yield json.loads(c.recv_bytes())
def measure(poe2, jobs, group='', done=None):
    res = [None] * len(jobs); seen = set()
    def take(got, at):
        for i, r, s in got:
            k = at[i]; seen.add(k)
            if r is not None:
                res[k] = r
                if done: done(k, r, s)
    if not jobs: return res
    if os.environ.get('BENCH_POOL'):
        try: take(shared(jobs, group), range(len(jobs)))
        except Exception as e: print('the open engines are gone, starting others:', repr(e)[:200], flush=True)
    left = [i for i in range(len(jobs)) if i not in seen]
    if left:
        p = Pool(poe2, min(many(), len(left)))
        try: take(p.run([jobs[i] for i in left], group), left)
        finally: p.close()
    slow = res.count(None)
    if slow: print('not answered by the open engines:', slow, flush=True)
    return res

def serve(poe2, warm, group):
    from multiprocessing.connection import Listener
    key = os.urandom(24); P = Pool(poe2, many(), warm, group); L = Listener(('127.0.0.1', 0), authkey=key)
    def gone():   # whoever started this has ended
        try: sys.stdin.buffer.read()
        except Exception: pass
        P.kill(); os._exit(0)
    threading.Thread(target=gone, daemon=True).start()
    print(json.dumps({'port': L.address[1], 'key': key.hex(), 'n': P.n}), flush=True)
    while True:
        try:
            with L.accept() as c:
                jobs, g = json.loads(c.recv_bytes())
                for a in P.run(jobs, g): c.send_bytes(json.dumps(a).encode())
        except Exception as e: print('a caller left:', repr(e)[:200], file=sys.stderr, flush=True)

if __name__ == '__main__':
    A = sys.argv[1:]; opt = lambda k: A[A.index(k) + 1] if k in A else ''
    if A[:1] != ['--serve'] or len(A) < 2: sys.exit(__doc__)
    serve(A[1], opt('--warm'), opt('--group'))
