#!/usr/bin/env python3
"""run.py: every crafting check in this folder, one after another, and at the end which are wrong. GitHub runs it on every push (.github/workflows/checks.yml).

  python3 -X utf8 local/tools/known/run.py [engine] [smart] [page]      (none: all three)

engine: the test_*.js ones, smart: test_smart.js alone (slow, and it wants memory), page: the test_*.py ones, through the real page (Go, terser, playwright and Chromium).
A new test_*.js or test_*.py is run without being named anywhere. One at a time, as some also hold a plan to how long it may take."""
import glob, os, re, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); LIMIT = 1200   # seconds for one check: a plan that never ends stops here
SETS = {'engine': lambda n: n.endswith('.js') and n != 'test_smart.js', 'smart': lambda n: n == 'test_smart.js', 'page': lambda n: n.endswith('.py')}
want = sys.argv[1:] or list(SETS); odd = [w for w in want if w not in SETS]
if odd: sys.exit('no such part: %s. There are %s' % (', '.join(odd), ', '.join(SETS)))
todo = [n for w in want for n in sorted(os.path.basename(p) for p in glob.glob(os.path.join(HERE, 'test_*.*'))) if SETS[w](n)]
if not todo: sys.exit('no checks found for ' + ', '.join(want))
bad = []; github = os.environ.get('GITHUB_ACTIONS')
for n in todo:
    t = time.time(); cmd = ['node'] if n.endswith('.js') else [sys.executable, '-X', 'utf8']
    try: r = subprocess.run(cmd + [os.path.join(HERE, n)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=LIMIT); code, out = r.returncode, r.stdout
    except subprocess.TimeoutExpired as e: code, out = 'stopped after %d minutes' % (LIMIT // 60), e.stdout or b''
    L = out.decode('utf-8', 'replace').splitlines(); wrong = [l for l in L if l.startswith('WRONG')]
    print('%s %-18s %4d s, %d held' % ('ok   ' if code == 0 else 'WRONG', n, time.time() - t, sum(l.startswith('ok ') for l in L)), flush=True)
    if code != 0:
        bad.append(n); show = L if len(L) < 60 else wrong[:30] + ['...'] + L[-15:]   # one that broke off says why in its last lines
        print('\n'.join('      ' + l[:600] for l in show), flush=True)
        if github: print('::error title=%s::%s' % (n, (' / '.join(wrong) or 'it broke off (%s): ' % code + next((l.strip() for l in reversed(L) if re.search(r'Error\b', l)), ' / '.join(L[-3:])))[:900].replace('%', '%25')), flush=True)
print('%d of %d are wrong: %s' % (len(bad), len(todo), ', '.join(bad)) if bad else 'all %d hold' % len(todo)); sys.exit(bool(bad))
