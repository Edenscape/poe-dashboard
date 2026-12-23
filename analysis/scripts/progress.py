#!/usr/bin/env python3
"""progress.py: how far a measuring script is, for the time left on the dashboard (app/eta.go reads measuring.json).

While POE2_MEMO names the run folder, stack_plan.py and par_run.py (what-ifs, live figures) keep prog_<job>.json there:
{at, left}: seconds left, from the questions still to ask and how long each has taken in this run. How many questions a job asks is
known from its last run (calls.json). measure_all.py puts the jobs together in measuring.json. Never stops a measurement."""
import json, os, time
DIR = os.environ.get('POE2_MEMO') or ''
GUESS = {'whatif': [3600, .05], 'whatif+plan': [4430, .05], 'live': [920, .09], 'stack': [20, 6]}   # questions, seconds each (a PC with 4 cores)
def read(f):
    try: return json.load(open(f, encoding='utf-8'))
    except Exception: return None
def write(f, d):
    try:
        with open(f + '.part', 'w', encoding='utf-8') as o: json.dump(d, o)
        os.replace(f + '.part', f)
    except OSError: pass   # Windows: someone is reading it; the next one gets through

class Job:
    def __init__(self, name, total=0, boot=0):
        self.name = name; self.f = os.path.join(DIR, 'prog_%s.json' % name.split('+')[0]); self.boot = boot
        c = (read(os.path.join(DIR, 'calls.json')) or {}) if DIR else {}; g = GUESS.get(name, [100, .1])
        # the same questions without the plan's upgrades (the head start) take as long each
        n, self.per = c.get(name) or [g[0], (c.get(name.split('+')[0]) or g)[1]]; self.total = total or n; self.sec = 0.0; self.asked = 0; self.show(0)
    def step(self, asked, seconds):   # so many questions really asked, in so many seconds
        self.asked += asked; self.sec += seconds
        if self.asked: self.per = self.sec / self.asked
    def show(self, known, boot=None):   # known: answers there are already, measured or reused
        if not DIR: return
        if boot is not None: self.boot = boot
        write(self.f, {'at': time.time(), 'left': round(self.boot + max(0, self.total - known) * self.per, 1)})
    def end(self, known):
        if not DIR: return
        write(self.f, {'at': time.time(), 'left': 0}); f = os.path.join(DIR, 'calls.json'); c = read(f) or {}
        c[self.name] = [known, self.per]; write(f, c)
