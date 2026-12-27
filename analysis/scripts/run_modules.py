#!/usr/bin/env python3
"""run_modules.py <poe2brain_dir_or_poe2> <build.xml from prep_build.py> <out_dir> <skill_group> [budget_div] [gear slots...]
Every poe2brain module the analysis uses, each on its own fresh load (see fresh.py), one JSON per module, then
digest.py writes <out_dir>/digest.txt: the one file to read. Runs the jobs side by side, each worker on its own Path of
Building process, and keeps what it can from the last run. Works on Windows, macOS and Linux.

Sections (SECTIONS, comma separated; default all). Overview always runs.
  overview  load, audit, Spirit, max hits                     always
  gear      gear score, runes, stat weights and uniques per gear slot (main weapons and armour; no uniques or weights
            for weapon-swap / set-3 slots, whose numbers are sheet artefacts, and no uniques for charms and flasks)
  skills    supports for every skill group (and Lineage candidates)
  passives  node search, respec
  bosses    boss checks
  risks     ablation
Cut 21 Dec 2026 (never used or always the same): both optimisers, the offline audit card, fix-gaps.
Gear slots: pass slot names to run the per-slot jobs for those slots only (Smart refresh passes the slots whose item
changed); with none, every equipped slot.

Saved results: <out_dir> is kept between runs (on a PC: <work>/runs/<character id>/mods). <out_dir>/_index.json records,
per module, the build it measured (a hash of the build XML and the module's arguments), the engine, when, and how long.
 - A selected module whose saved result measured this exact build with this engine is reused, not rerun (FORCE=1 reruns).
 - A module outside the selected sections keeps its saved result, marked stale in the index when the build moved.
<out_dir>/run_summary.json lists what ran, what was reused, what is stale, what was kept from other slots, failures and seconds per job.

Environment: TREE (PoB's tree.json, from engine.py: lets the digest drop passives it cannot measure), SECTIONS, JOBS (workers; default: cores.py's answer for this computer), FORCE=1, NO_RUNES=1 (set it when prep_build.py
removed socketed-rune lines: the rune solver then sees empty sockets and its picks are wrong)."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, threading, time, html
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fresh import exe, fresh, load_path
import timelog, cores
if len(sys.argv) < 5: sys.exit(__doc__)
T0 = time.time()
P, X, O, G = exe(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
B = sys.argv[5] if len(sys.argv) > 5 else '100'
ALL = ['overview', 'gear', 'skills', 'passives', 'bosses', 'risks']
SEC = [s.strip().lower() for s in os.environ.get('SECTIONS', 'all').split(',') if s.strip()]
SEC = set(ALL) if not SEC or 'all' in SEC else set(SEC) | {'overview'}
bad = SEC - set(ALL)
if bad: sys.exit('unknown section(s): %s (use %s)' % (', '.join(sorted(bad)), ', '.join(ALL)))
FORCE = os.environ.get('FORCE', '0') == '1'
JOBS = int(os.environ.get('JOBS') or cores.workers())
JOBS = max(1, JOBS)
BASE_ENV = dict(os.environ, POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')  # engine.py updates; no network per call

XT = open(X, encoding='utf-8', errors='replace').read()
_active = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % ((re.search(r'<Items [^>]*activeItemSet="(\d+)"', XT) or [None, '1'])[1]), XT, re.S)
_sl = [(re.search(r'itemId="(\d+)"', m.group(0)), re.search(r'name="([^"]*)"', m.group(0))) for m in re.finditer(r'<Slot [^>]*>', _active.group(1) if _active else XT)]
EQUIPPED = [html.unescape(n.group(1)) for i, n in _sl if i and n and i.group(1) != '0']  # attribute order varies (charms and flasks put active= first)
EQUIPPED = list(dict.fromkeys(e for e in EQUIPPED if not re.match(r'(Arm|Leg) \d', e)))  # body-part augment slots carry no item choice
SLOTS = [s for s in sys.argv[6:] if s] or EQUIPPED
NO_WEIGHTS = re.compile(r'^(Charm|Flask|Prospero)')  # stat weights are empty there; their lines and the uniques that fit are scored instead
_ss = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', XT); _ss = _ss.group(1) if _ss else '1'
_body = re.search(r'<SkillSet [^>]*id="%s"[^>]*>(.*?)</SkillSet>' % _ss, XT, re.S)
GROUPS = []
for i, m in enumerate(re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', _body.group(1) if _body else XT, re.S)):
    names = re.findall(r'nameSpec="([^"]*)"', m.group(2))
    if names and names[0] and 'enabled="false"' not in m.group(1).split('includeInFullDPS')[0] and 'source="' not in m.group(1):
        GROUPS.append((i + 1, html.unescape(names[0])))
def sk(s): return re.sub(r'[^A-Za-z0-9]+', '_', s).strip('_')

# ---- the jobs: (name, section, timeout, args)
J = [('audit', 'overview', 300, ['pob', 'audit']), ('spirit', 'overview', 300, ['pob', 'spirit']),
     ('hcaudit', 'overview', 300, ['pob', 'hc-audit']), ('supports', 'skills', 300, ['pob', 'supports']),
     ('nodes_dps', 'passives', 300, ['pob', 'nodes', '--mode', 'perPoint', '--stat', 'FullDPS', '--top', '10']),
     ('nodes_ehp', 'passives', 300, ['pob', 'nodes', '--mode', 'perPoint', '--stat', 'TotalEHP', '--top', '10']),
     ('respec_dps', 'passives', 300, ['pob', 'respec', '--points', '4', '--stat', 'CombinedDPS', '--cap-resists']),
     ('boss_arbiter', 'bosses', 300, ['pob', 'boss-check', 'Arbiter of Ash']), ('boss_xesht', 'bosses', 300, ['pob', 'boss-check', 'Xesht']),
     ('ablate_all', 'risks', 600, ['pob', 'ablate', '--kind', 'all', '--top', '15']),
     ('gearscore', 'gear', 600, ['gear_lines.py'])]   # one of ours: it asks poe2brain's gear score in parts, so it does not run out of time
if os.environ.get('NO_RUNES', '0') != '1':
    J.append(('runes', 'gear', 300, ['pob', 'runes', '--objective', 'balanced', '--offline-prices']))
SWAPSET = re.compile(r'(Swap|Set \d)')  # weapon-swap and set-3 slots: PoB measures them as if you fought with them
NO_UNIQ = re.compile(r'^(Charm|Flask)')   # unique charms and flasks never gained in any run so far
for s in SLOTS:
    if SWAPSET.search(s): continue
    if not NO_WEIGHTS.match(s):
        for o in ('dps', 'ehp'):
            J.append(('w_%s_%s' % (sk(s), o), 'gear', 300, ['pob', 'weights', '--equip-slot', s, '--objective', o]))
    # every unique that fits the slot, measured in place of what is there (delta has DPS, EHP and resistances)
    if not NO_UNIQ.match(s): J.append(('u_%s' % sk(s), 'gear', 300, ['pob', 'eval-item', '--rank-uniques', s, '--limit', '60']))
for gi, gname in GROUPS:
    # every group: legal swaps (--best-swap replaces the weakest support) and a long list so lineage.py can find the
    # Lineage supports that fit the budget
    J.append(('sup_g%d' % gi, 'skills', 300, ['pob', 'supports', '--group', str(gi), '--top', '80', '--best-swap']))

# ---- saved results
os.makedirs(O, exist_ok=True)
IDX_F = os.path.join(O, '_index.json')
try: IDX = json.load(open(IDX_F, encoding='utf-8'))
except Exception: IDX = {}
try: ENGINE = subprocess.run([P, '--version'], capture_output=True, text=True, timeout=60, env=BASE_ENV).stdout.strip()[-80:]
except Exception: ENGINE = ''
XSHA = hashlib.sha1((XT + '|' + str(G)).encode('utf-8')).hexdigest()
def key(args): return hashlib.sha1((XSHA + '|' + ENGINE + '|' + json.dumps(args)).encode('utf-8')).hexdigest()[:16]

todo, reused, stale = [], [], []
for name, sec, to, args in J:
    k = key(args); prev = IDX.get(name) or {}
    have = os.path.exists(os.path.join(O, name + '.json')) and prev.get('ok')
    if sec not in SEC:
        if have and prev.get('key') != k: stale.append(name); prev['stale'] = True
        continue
    if have and prev.get('key') == k and not FORCE: reused.append(name); prev['stale'] = False; continue
    todo.append((name, sec, to, args, k))
for _cut in ('optimize_dps', 'optimize_ehp', 'auditcard', 'fixgaps'):
    for _e in ('.json', '.err'):
        try: os.remove(os.path.join(O, _cut + _e))
        except OSError: pass
    IDX.pop(_cut, None)
_names = {j[0] for j in J}
kept = sorted(nm for nm, v in IDX.items() if nm not in _names and os.path.exists(os.path.join(O, nm + '.json')))  # other slots' gear jobs, groups no longer there

json.dump({'total': len(todo), 'at': time.time()}, open(os.path.join(O, '_total.json'), 'w'))  # for ahead.py's progress

# ---- workers: each has its own Path of Building process (poe2brain's daemon runs one request at a time)
TMP = tempfile.gettempdir()
PY = os.path.join(os.path.dirname(P), 'python.exe' if os.name == 'nt' else 'python')
def sock_path(w):
    tag = 'p2b-%d-%d' % (os.getpid(), w)
    return os.path.join(TMP, tag + ('.tcp.json' if os.name == 'nt' else '.sock'))
DAEMONS, ENVS = [], []
nw = min(JOBS, max(1, len(todo)))
if nw > 1 and os.path.exists(PY):
    for w in range(nw):
        sp = sock_path(w)
        kw = {'creationflags': 0x08000000} if os.name == 'nt' else {}  # CREATE_NO_WINDOW
        try:
            DAEMONS.append(subprocess.Popen([PY, '-m', 'poe2brain.pob.daemon', '--socket', sp, '--pid-file', sp + '.pid', '--idle-timeout', '600'],
                                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=BASE_ENV, **kw))
            ENVS.append(dict(BASE_ENV, POE2BRAIN_POB_SOCKET=sp))
        except Exception:
            break
    t = time.time()
    while time.time() - t < 60 and not all(os.path.exists(e['POE2BRAIN_POB_SOCKET']) for e in ENVS): time.sleep(0.5)
    ENVS = [e for e in ENVS if os.path.exists(e['POE2BRAIN_POB_SOCKET'])]
if not ENVS: ENVS = [BASE_ENV]  # one worker on poe2brain's own daemon
free = list(range(len(ENVS))); lock = threading.Lock(); ran, failed, secs = [], [], {}
pid = os.getpid(); n = [0]

def run(job):
    name, sec, to, args, k = job
    with lock: w = free.pop(); n[0] += 1; sl = 'm%d_%d' % (pid, n[0])
    env = ENVS[w]; t = time.time(); ok = False
    try:
        fresh(P, X, sl, G, env=env)
        a = ([PY, '-X', 'utf8', os.path.join(os.path.dirname(os.path.abspath(__file__)), args[0])] + args[1:] if args[0].endswith('.py') else [P] + args) + ['--slot', sl, '--json', '--full']
        p = subprocess.run(a, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=to, env=env)
        open(os.path.join(O, name + '.json'), 'w', encoding='utf-8').write(p.stdout)
        open(os.path.join(O, name + '.err'), 'w', encoding='utf-8').write(p.stderr)
        ok = p.returncode == 0
    except subprocess.TimeoutExpired:
        pass
    finally:
        for f in (load_path(sl), os.path.join(TMP, 'fresh_%s.xml' % sl)):
            try: os.remove(f)
            except OSError: pass
        with lock:
            free.append(w); secs[name] = round(time.time() - t, 1)
            IDX[name] = {'key': k, 'engine': ENGINE, 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 's': secs[name], 'ok': ok, 'stale': False, 'section': sec}
            (ran if ok else failed).append(name)
            if not ok: print('FAILED: ' + name, flush=True)

try:
    fresh(P, X, 'm%d_0' % pid, G, env=ENVS[0]); shutil.copy(load_path('m%d_0' % pid), os.path.join(O, 'load.json'))
    # longest first, so the slow optimisers do not end up last on one worker
    todo.sort(key=lambda j: -(IDX.get(j[0], {}).get('s') or j[2] / 30))
    with ThreadPoolExecutor(len(ENVS)) as ex: list(ex.map(run, todo))
finally:
    for d in DAEMONS:
        try: d.terminate(); d.wait(10)
        except Exception: pass
    for e in ENVS:
        for f in (e.get('POE2BRAIN_POB_SOCKET'), (e.get('POE2BRAIN_POB_SOCKET') or '') + '.pid'):
            if f and f != os.environ.get('POE2BRAIN_POB_SOCKET'):
                try: os.remove(f)
                except OSError: pass
    json.dump(IDX, open(IDX_F, 'w', encoding='utf-8'), indent=1)

open(os.path.join(O, 'coverage_input.json'), 'w', encoding='utf-8').write(json.dumps({'slots': EQUIPPED, 'groups': GROUPS}))
d = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'digest.py'), O, X] + ([os.environ['TREE']] if os.environ.get('TREE') else []), capture_output=True, text=True, encoding='utf-8', errors='replace')
open(os.path.join(O, 'digest.txt'), 'w', encoding='utf-8').write(d.stdout)
summ = {'sections': sorted(SEC), 'slots': SLOTS if sys.argv[6:] else 'all', 'workers': len(ENVS), 'ran': sorted(ran), 'reused': sorted(reused),
        'stale': sorted(stale), 'kept': kept, 'failed': sorted(failed), 'seconds': round(time.time() - T0), 'job_seconds': dict(sorted(secs.items(), key=lambda x: -x[1]))}
json.dump(summ, open(os.path.join(O, 'run_summary.json'), 'w', encoding='utf-8'), indent=1)
print(json.dumps({k: (len(v) if isinstance(v, list) and k != 'sections' else v) for k, v in summ.items() if k != 'job_seconds'}))
timelog.log(O, 'modules', time.time() - T0, '%d measured, %d reused, %d failed, %d at once; slowest: %s' % (len(ran), len(reused), len(failed), len(ENVS), ', '.join('%s %ds' % x for x in sorted(secs.items(), key=lambda x: -x[1])[:3]) or '-'))
print('done: read ' + os.path.join(O, 'digest.txt') if d.returncode == 0 else 'digest failed: ' + d.stderr[-500:])
