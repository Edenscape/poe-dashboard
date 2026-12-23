#!/usr/bin/env python3
"""timelog.py: timing.log, one line per step of an analysis, kept from run to run in <work>/runs/<id>/timing.log.

  00:41:07    4:55  app     modules  4:28  47 measured, 0 reused, 4 at once
  clock     run at  who     step     took  what
A step done twice in one run is marked AGAIN, and time between steps (Claude reading, planning, writing, or waiting on a prompt)
gets a line of its own. The scripts call log() themselves; from a shell: timelog.py <run dir> "<step>" [seconds] [note]"""
import datetime as dt, os, re, sys, time
KEEP = 400   # lines

def run_dir(p):
    p = os.path.abspath(p)
    while os.path.basename(p) in ('mods', 'build', 'pick'): p = os.path.dirname(p)
    return p
def mmss(s): s = max(0, round(s)); return '%d:%02d' % (s // 60, s % 60)
def _read(f):
    try: return open(f, encoding='utf-8', errors='replace').read().splitlines()
    except OSError: return []
def start(where, note='', at=None):
    f = os.path.join(run_dir(where), 'timing.log')
    try:
        old = _read(f)[-KEEP:]; os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f, 'w', encoding='utf-8') as o:
            o.write('\n'.join(old + ([''] if old else []) + ['=== %s  %s' % (dt.datetime.fromtimestamp(at or time.time()).strftime('%Y-%m-%d %H:%M:%S'), note)]) + '\n')
    except OSError: pass
def log(where, step, seconds=0, note='', by=None):
    """Never stops an analysis: a log that cannot be written is skipped."""
    try:
        f = os.path.join(run_dir(where), 'timing.log'); now = time.time(); by = by or os.environ.get('POE2_TIMING_BY') or 'Claude'
        L = _read(f); h = [i for i, l in enumerate(L) if l.startswith('=== ')]
        if not h: start(where, 'started by hand', now - seconds); L = _read(f); h = [i for i, l in enumerate(L) if l.startswith('=== ')]
        T0 = dt.datetime.strptime(L[h[-1]][4:23], '%Y-%m-%d %H:%M:%S').timestamp(); end = T0; n = 0
        for l in L[h[-1] + 1:]:
            m = re.match(r'\S+\s+(\d+):(\d\d)  (\S+)\s+(.*?)  +\d+:\d\d', l)
            if not m: continue
            if m[3] != 'behind': end = max(end, T0 + int(m[1]) * 60 + int(m[2]))
            n += m[4].strip() == step
        row = lambda t, who, st, took, tx: '%s  %6s  %-7s %-24s %6s  %s' % (dt.datetime.fromtimestamp(t).strftime('%H:%M:%S'), mmss(t - T0), who, st, mmss(took), tx)
        out = []; gap = now - seconds - end
        if by != 'behind' and gap >= 15: out.append(row(now - seconds, 'Claude', '(between steps)', gap, 'reading, planning, writing or waiting'))
        out.append(row(now, by, step, seconds, ('AGAIN (%d times in this run)  ' % (n + 1) if n else '') + note).rstrip())
        with open(f, 'a', encoding='utf-8') as o: o.write('\n'.join(out) + '\n')
    except Exception: pass

if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    log(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 0, ' '.join(sys.argv[4:]))
