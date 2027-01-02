#!/usr/bin/env python3
"""ahead.py: the part of an analysis that needs no Claude. The dashboard's desktop app starts it when the player presses
"Run the deep analysis", so the download, the build check and every measurement are under way before Claude has read the guide.

  ahead.py --setup <state.json>              only get the tools ready (the "Get ready" button): engine.py
  ahead.py --request <analyses/<id>/request.json>
                                             engine.py, order.py, main_skill.py, prep_build.py, conditions.py, dropped_nodes.py, changes.py (refresh), run_modules.py, lineage.py
                                             With "by": "app" in the request, autoplan.py then chooses, measures and writes the result
                                             itself, and no Claude is needed at all.
  ahead.py --wait <analyses/<id>>            for Claude: waits until that is done (at most --max seconds, default 540; run it again if
                                             it says "still running") and prints what is ready, or what failed and has to be done by hand

State: <analyses/<id>>/ahead.json {state: running|ready|failed, stage, done, total, at, pid, ...}. Everything it makes is in
<work>/runs/<id>/ (code.txt, prev.txt, build/, mods/, timing.log), where <work> is ~/poe2-analysis, as SKILL.md says. Runs on any OS.
Once it is ready it goes on in the background with the part of the what-ifs and live figures that does not depend on the plan
(memo.py keeps the answers), while Claude reads and plans; measure_all.py waits for that and then has little left to do."""
import argparse, base64, glob, json, os, re, subprocess, sys, threading, time, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time()
if os.path.join(HERE, 'quick') not in os.environ.get('PYTHONPATH', ''): os.environ['PYTHONPATH'] = os.pathsep.join(p for p in (os.path.join(HERE, 'quick'), os.environ.get('PYTHONPATH')) if p)   # every poe2brain process this starts opens Path of Building the quick way (quick/sitecustomize.py)
sys.path.insert(0, HERE)
import cores, timelog, knobs
from main_skill import candidates
ap = argparse.ArgumentParser()
ap.add_argument('--setup'); ap.add_argument('--request'); ap.add_argument('--wait'); ap.add_argument('--max', type=int, default=540)
ap.add_argument('--work', default=os.path.join(os.path.expanduser('~'), 'poe2-analysis')); A = ap.parse_args()
W = os.path.abspath(A.work); PY = [sys.executable, '-X', 'utf8']
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
def load(p, d=None):
    for _ in range(3):
        try: return json.load(open(p, encoding='utf-8-sig'))
        except FileNotFoundError: return d
        except Exception: time.sleep(0.2)
    return d

# ---------- Claude's side ----------
if A.wait:
    f = os.path.join(A.wait, 'ahead.json'); end = time.time() + A.max
    while True:
        s = load(f)
        if not s: print('NOT STARTED: do the steps yourself (SKILL.md steps 2 to 4).'); sys.exit(0)
        old = time.time() - os.path.getmtime(f) > 90   # it writes at least every 5 seconds
        if s['state'] != 'running' or old: break
        if time.time() > end: print('still running: %s %s/%s. Run this command again.' % (s.get('stage'), s.get('done', 0), s.get('total', '?'))); sys.exit(0)
        time.sleep(2)
    if s['state'] == 'running': s['state'] = 'failed'; s['error'] = 'it stopped by itself during "%s"' % s.get('stage')
    print(json.dumps(s, indent=1, ensure_ascii=False)); sys.exit(0)

# ---------- the app's side ----------
OUT = os.path.abspath(A.setup) if A.setup else os.path.join(os.path.dirname(os.path.abspath(A.request)), 'ahead.json')
os.environ['POE2_TIMING_BY'] = 'app'; RUN = None; AUTO = False   # RUN: this character's run folder, for timing.log; AUTO: no Claude, autoplan.py finishes it
S = {'state': 'running', 'stage': 'Getting the tools ready', 'done': 0, 'total': 0, 'started_at': now(), 'pid': os.getpid(), 'seconds': {}}
lock = threading.Lock()
def save(**k):
    with lock:
        S.update(k); S['at'] = now()
        with open(OUT + '.part', 'w', encoding='utf-8') as o: json.dump(S, o, ensure_ascii=False)
        for i in range(20):   # Windows refuses to replace a file someone is reading
            try: os.replace(OUT + '.part', OUT); return
            except PermissionError: time.sleep(0.05)
watch = {'mods': None, 'since': 0}
def asked():
    try: return open(A.request, 'rb').read()
    except OSError: return None
ASKED = asked() if A.request else None
def beat():
    while S['state'] == 'running':
        k = {}
        if A.request and asked() != ASKED and asked() != ASKED:   # stopped, or asked again since: this run is not wanted any more, even if the app was closed in between
            print('stopped: the request is gone or has changed', flush=True); os._exit(3)
        if watch['mods']:
            k['done'] = sum(1 for f in glob.glob(os.path.join(watch['mods'], '*.err')) if os.path.getmtime(f) >= watch['since'])
            t = load(os.path.join(watch['mods'], '_total.json')); k['total'] = (t or {}).get('total', 0) if (t or {}).get('at', 0) >= watch['since'] else 0
        if S['state'] == 'running': save(**k)
        time.sleep(4)
def beats():   # one look that fails (a full drive, a file gone in between) must not end the sign of life: the app takes two silent minutes for a dead run and stops it
    while S['state'] == 'running':
        try: beat()
        except Exception as x:
            try: print('no sign of life written: %r' % x, flush=True)
            except Exception: pass
            time.sleep(4)
def last_word(**k):   # why it stopped, also when the drive is full: what the run held open is let go of in the next seconds
    for i in range(5):
        try: save(**k); return
        except OSError: time.sleep(2)
class Stop(Exception): pass
STEP = {'engine.py': 'tools', 'main_skill.py': 'main skill', 'prep_build.py': 'build check', 'lineage.py': 'lineage gems'}   # run_modules.py logs itself
def run(name, args, env=None, ok=(0,), label=None):
    t = time.time(); p = subprocess.run(PY + [os.path.join(HERE, args[0])] + args[1:], capture_output=True, text=True, encoding='utf-8', errors='replace', env=dict(os.environ, **(env or {})))
    S['seconds'][name] = S['seconds'].get(name, 0) + round(time.time() - t)
    if RUN and args[0] in STEP: timelog.log(RUN, label or STEP[args[0]], time.time() - t, '' if p.returncode in ok else 'FAILED')
    if p.returncode not in ok: raise Stop('%s failed: %s' % (args[0], ((p.stdout or '')[-400:] + (p.stderr or '')[-600:]).strip()))
    return p.stdout
last = lambda s: json.loads([l for l in s.strip().splitlines() if l.startswith('{')][-1])
def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
def fnv(s):
    h = 0x811c9dc5
    b = s.encode('utf-16-le')
    for i in range(0, len(b), 2): h = ((h ^ (b[i] | b[i + 1] << 8)) * 16777619) & 0xffffffff
    return '%08x' % h

EARLY = {}   # what is known before the analysis is whole, for the page (`early` in progress.json, src/early.js): only what does not change any more. autoplan.py adds the plan
def progress(stage, step):   # the page's bar, when there is no Claude to write it
    if not AUTO: return
    f = os.path.join(os.path.dirname(OUT), 'progress.json')
    with open(f + '.part', 'w', encoding='utf-8') as o: json.dump({'stage': stage, 'step': step, 'steps': 4, 'by': 'app', 'started_at': S['started_at'], 'updated_at': now(), **({'early': EARLY} if EARLY else {})}, o)
    for i in range(20):
        try: os.replace(f + '.part', f); return
        except PermissionError: time.sleep(0.05)
def prices(name, D):
    '''last night's prices when this PC is online, else the ones that came with the app'''
    kit, out = os.path.join(os.path.dirname(HERE), name + '.json'), os.path.join(D, name + '.json')
    if os.environ.get('POE2_PINS') == 'kit': return kit   # a test: the data of this branch, not of main (31 Dec 2026: a change to top_builds.json was tested on the old file)
    try:
        import urllib.request
        b = urllib.request.urlopen('https://raw.githubusercontent.com/Edenscape/poe-dashboard/main/local/data/%s.json' % name, timeout=8).read(); json.loads(b)
        with open(out, 'wb') as o: o.write(b)
        return out
    except Exception: return kit

def planted(rows, b):
    """the Banner row, once banner.py says whether the build keeps it planted on a boss: counted from 90% of the fight. Returns its new value, or None to leave the config alone"""
    r = next((r for r in rows if r['var'] == 'bannerPlanted'), None)
    if not r or r.get('off_by_player') or r['state'] not in ('on', 'sometimes'): return None
    if isinstance((b or {}).get('share'), (int, float)): r['share'] = b['share']   # how much of the fight it is held, for sway.py: the bar is our own choice
    if (b or {}).get('share', 0) >= knobs.BAR:
        r.update(value=True, state='on', by=b['by'], why='Your attacks fill the Glory for %s in about %g seconds on a boss, hitting half of the time, and it lasts %g, so it can stay up. You still have to stay near it' % (b['by'][0], b['fill'], b['lasts'])); return True
    r['state'] = 'sometimes'
    if (b or {}).get('many'): r['why'] = 'You can place one Banner at a time and your build has %d, while Path of Building counts them all as planted' % b['many']
    if r.pop('assumed', None): r['value'] = True; return False   # an earlier analysis switched it on and the build no longer holds it
    return None
def spends(rows, b):
    """the Rage row, once ragekept.py says how much the build makes and spends: False when it was counted and is not kept up, so that the config lets go of it. What the player set stays"""
    r = next((r for r in rows if r['var'] == 'multiplierRage' and r['state'] == 'on' and r.get('spent_by')), None)
    if not r or not b: return None
    r['made'], r['spent'] = b['made'], b['spent']
    if b['made'] >= b['spent']: r['why'] = 'Your hits make about %g Rage a second on a boss and %s spends about %g, so it stays up' % (b['made'], r['spent_by'][0], b['spent']); return None
    r['why'] = 'Your hits make about %g Rage a second on a boss and %s spends about %g, so it does not stay up' % (b['made'], r['spent_by'][0], b['spent'])
    if not r.pop('assumed', None): return None
    r['state'] = 'sometimes'; return False
def lasting(rows, shock, up):
    '''the Exposure rows a passive keeps from running out while the boss is Shocked, now counted as up; shock: the Shock row, up: how much of a fight it holds'''
    out = [r for r in rows if r.get('lasting') and r['state'] == 'sometimes' and not r.get('off_by_player')] if shock.get('state') == 'on' and up >= knobs.BAR else []
    for r in out:
        r.update(value=True, state='on', why='%s applies Exposure, and with %s it does not run out while the boss is Shocked, which your hits keep up about %d%% of the time' % ((r.get('by') or ['Your build'])[0], r['lasting'], round(up * 100)))
        r['by'] = list(dict.fromkeys((r.get('by') or []) + [r['lasting']])); r['rests'] = shock.get('var') or 'conditionEnemyShocked'   # it goes when Shock does (sway.other)
    return out

BEAST = re.compile(r'^(companion|spectre):.*')
def main():
    global RUN, AUTO
    if A.request:
        R = load(A.request) or {}
        if R.get('trade') == 'none': R['budget_div'] = knobs.FIND   # no trade: how rare a thing may be, not what may be spent
        RUN = os.path.join(W, 'runs', R['id'])
        timelog.start(RUN, '%s, %s analysis, app %s%s, %d threads' % (R.get('name') or R['id'], R.get('mode') or 'full', R.get('dashboard_version') or '?', ', by the app' if R.get('by') == 'app' else '', os.cpu_count() or 0), T0)
        AUTO = R.get('by') == 'app'; progress('Getting ready', 1)
    try: e = last(run('Getting the tools ready', ['engine.py', '--work', W], ok=(0, 1)))
    except Stop: raise
    if e['failed']: raise Stop('setting up: ' + e['failed'] + ' (logs in ' + W + ')')
    save(poe2=e['poe2'], tree=e['tree'], work=W, engine='poe2brain %s, Path of Building %s' % (e['poe2brain'], e['pob']))
    if A.setup: return
    D = RUN; B = os.path.join(D, 'build'); M = os.path.join(D, 'mods')
    os.makedirs(B, exist_ok=True); os.makedirs(M, exist_ok=True)
    put = lambda n, t: (open(os.path.join(D, n), 'w', encoding='utf-8', newline='').write(t), os.path.join(D, n))[1]
    code = put('code.txt', R['code'].strip()); prev = R.get('previous') or {}
    pc = put('prev.txt', prev['code_analysed'].strip()) if prev.get('code_analysed') else None
    # passives the player marked on the tree as taken or not taken (tree_marks), for a code that differs from the game: measured that way.
    # They belong to the code they were made on. The result keeps the code as pasted.
    from treepath import Tree, mark
    def fnv0(s):
        h = 0x811c9dc5; b = s.encode('utf-16-le')
        for i in range(0, len(b), 2): h ^= b[i] | (b[i + 1] << 8); h = (h * 16777619) & 0xffffffff
        return '%08x' % h
    def marked(c, m):
        x, did = mark(dec(c), e['tree'], m); return (base64.b64encode(zlib.compress(x.encode('utf-8'))).decode().replace('+', '-').replace('/', '_') if did['add'] or did['drop'] else c), did
    obj = lambda v: (json.loads(v) if isinstance(v, str) and v else v) or {}   # saved as text
    TM = obj(R.get('tree_marks'))
    if TM and TM.get('code') == fnv0(R['code']):
        c_, did = marked(R['code'].strip(), TM); T_ = Tree(e['tree']); nm_ = lambda L: list(dict.fromkeys(T_.n[i].get('name') for i in L if i in T_.n and (T_.n[i].get('isNotable') or T_.n[i].get('isKeystone'))))
        if c_ != R['code'].strip(): save(code_raw=put('code_raw.txt', R['code'].strip()), tree_marks={'have': TM.get('have') or {}, 'gone': TM.get('gone') or [], 'attr': TM.get('attr') or {}, **did, 'names': nm_(did['add']), 'names_off': nm_(i for i in did['drop'] if i not in did['add'])}); code = put('code.txt', c_)
    if pc and prev.get('tree_marks'): pc = put('prev.txt', marked(prev['code_analysed'].strip(), obj(prev['tree_marks']))[0])
    # Path of Building numbers the skill groups anew when a weapon gives a skill the build also has: the code goes on in that order, so a group's number means the same skill everywhere (order.py).
    # Whoever compares codes (changes.py) gets it as it was.
    plain, said = code, {}
    try: said = last(subprocess.run([os.path.join(os.path.dirname(e['poe2']), 'python.exe' if os.name == 'nt' else 'python'), '-X', 'utf8', os.path.join(HERE, 'order.py'), '--code-file', code, '--out', os.path.join(D, 'code_order.txt')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300, **({'creationflags': 0x08000000} if os.name == 'nt' else {})).stdout)
    except Exception as x: said = {'moved': False, 'left': 'order.py did not answer: ' + repr(x)[:200]}
    if said.get('moved'): code = os.path.join(D, 'code_order.txt')
    save(order=said, **({'code_raw': put('code_raw.txt', R['code'].strip())} if said.get('moved') else {}))
    cfg = R.get('config_json') or '{}'; cf = put('config.json', cfg); off = ','.join(R.get('buffs_off') or [])
    P, T = e['poe2'], e['tree']; py = os.path.join(os.path.dirname(P), 'python.exe' if os.name == 'nt' else 'python')
    save(stage='Checking the build'); progress('Checking the build', 1)
    opt = os.path.join(os.path.dirname(HERE), 'configopts.json')
    # the main skill: the player's choice, or every damage skill measured (main_skill.py)
    last_skill = R.get('main_skill_last') or ''   # the skill the saved plan was made for: from the plan itself when it says so
    if pc and not (said.get('moved') and last_skill) and str((prev.get('plan') or {}).get('skill_group') or '').isdigit():   # not by its number when the numbers of this build's code are not Path of Building's
        try: last_skill = next((c['skill'] for c in candidates(dec(prev['code_analysed']))[0] if c['group'] == int(prev['plan']['skill_group'])), last_skill)
        except Exception: pass
    ms = last(run('Finding the main skill', ['main_skill.py', '--poe2', P, '--tree', T, '--configopts', opt, '--code-file', code, '--out', os.path.join(D, 'pick'), '--want', R.get('main_skill') or '',
                   '--last', last_skill, '--config-json', '@' + cf] + (['--prev-code-file', pc] if pc else []) + (['--buffs-off', off] if off else [])))
    group = str(ms['group'])
    save(main_skill=ms['skill'], last_skill=last_skill, main_skill_pick=ms, dir=D, build=os.path.join(B, 'build.xml'), mods=M, code_file=code, prev_code_file=pc, skill_group=int(group))
    full = {}
    def prep(g, src, label=None):
        c_ = cf; w = {}
        if full.get('rage'): w['multiplierRage'] = 99   # Rage at its maximum goes into the build file as more than that: Path of Building stops at the maximum, and an upgrade that raises it counts
        if full.get('penalty') is not None: w['resistancePenalty'] = full['penalty']   # only in the build file: written into the character's settings it would still be there after the campaign
        if w: c_ = put('config_full.json', json.dumps(dict(json.load(open(cf, encoding='utf-8')), **w)))
        run('Checking the build', ['prep_build.py', '--poe2', P, '--out', B] + src + (['--prev-code-file', pc] if pc else []) + ['--skill-group', str(g), '--config-json', '@' + c_] + (['--buffs-off', off] if off else []) + (['--main-active', str(ms['main_active'])] if ms.get('main_active') and str(g) == str(ms['group']) else []), ok=(0, 1, 2, 3), label=label)
        return load(os.path.join(B, 'prep.json')) or {}
    # in the campaign the game takes less off the resistances than at its end, which Path of Building assumes unless the code says otherwise (31 Dec 2026: a level 34 character read as 99 under its cap)
    x_ = dec(open(code, encoding='utf-8').read()); full['penalty'] = None if 'name="resistancePenalty"' in x_ or 'resistancePenalty' in cfg else knobs.penalty(R.get('level') or (re.search(r'<Build [^>]*\blevel="(\d+)"', x_) or [0, 0])[1])
    if full['penalty'] is not None: save(penalty=full['penalty'])
    src = ['--code-file', code]; q = prep(group, src)
    if not q: raise Stop('prep_build.py wrote no prep.json')
    # Path of Building numbers the skill groups itself once the build is loaded. If the group that was chosen now holds another skill
    # (a granted group it could not match is rebuilt at the end of the list), find the chosen skill again by its name before anything is measured.
    names_ = {str(k): v for k, v in (q.get('skill_groups') or {}).items()}; want_ = [n for n in [ms.get('skill')] + list(ms.get('names') or []) if n]
    same_ = lambda a_, b_: bool(a_ and b_) and (lambda x_, y_: x_ == y_ or x_ in y_ or y_ in x_)(*(BEAST.sub(r'\1', re.sub(r' minion$', '', str(t_).strip().lower())) for t_ in (a_, b_)))   # Path of Building says "Skeletal Arsonist Minion" for the gem "Skeletal Arsonist", and calls every companion by the name of the last one
    if want_ and names_ and not any(same_(names_.get(group), w_) for w_ in want_):
        again = [k for k, v in names_.items() if same_(v, ms.get('skill'))]
        if len(again) != 1: raise Stop('Path of Building numbers this build\'s skills differently from its code: group %s holds %s there, not %s. Open the code in Path of Building, select %s as the main skill, export it again and analyse that.' % (group, names_.get(group) or 'nothing', ms.get('skill'), ms.get('skill')))
        group = again[0]; save(skill_group=int(group)); q = prep(group, src)
    # no damage at all: every gain would be a share of nothing (and the run used to stop 15 minutes later, dividing by zero)
    if not ((q.get('audit_first') or [0])[0] or (q.get('load') or {}).get('combined_dps')):
        import squire; sq_ = squire.look(x_, (load(T) or {}).get('nodes', {}))
        if sq_ and sq_['main']: raise Stop('This build looks made around your Squire, who uses %s. Path of Building has no damage for him and reads none for %s either, so there is nothing to measure an upgrade against. If you have a damage skill of your own, choose it in the Analyse panel.' % (squire.names(sq_['hits']), ms.get('skill') or 'your own skills'))
        raise Stop('Path of Building reads no damage for %s, so nothing can be measured against it. Choose another main skill in the Analyse panel, or select the skill that does your damage in Path of Building and export the code again.' % (ms.get('skill') or 'the main skill'))
    if not q.get('stable'): raise Stop('the build is UNSTABLE in Path of Building (drift %s%%): bisect its items first (SKILL.md step 3)' % q.get('drift_pct'))
    def ask(script):   # one number about the build, straight from Path of Building
        try: return float(subprocess.run([py, '-X', 'utf8', os.path.join(HERE, script), '--build', os.path.join(B, 'build.xml'), '--group', group], capture_output=True, text=True, timeout=120, **({'creationflags': 0x08000000} if os.name == 'nt' else {})).stdout.split()[-1])
        except Exception: return 0
    def count(rows, var, v):   # a condition the analysis counts: into the list the page shows and into the config
        w = json.load(open(cf, encoding='utf-8')); w[var] = v
        for f_, v_, k_ in ((cj, rows, {'indent': 1}), (cf, w, {'separators': (',', ':')})): json.dump(v_, open(f_, 'w', encoding='utf-8'), ensure_ascii=False, **k_)
    # the combat conditions this build makes by itself go into the config before anything is measured (SKILL.md step 3)
    cond = None
    if os.path.exists(opt):
        was = put('prev_doc.json', json.dumps({'analysis': {'detail': {'conditions': prev.get('conditions') or []}}})); cj = os.path.join(D, 'conditions.json')
        c = json.loads(run('Checking the build', ['conditions.py', '--build', os.path.join(B, 'build.xml'), '--tree', T, '--group', group, '--configopts', opt, '--config-json', '@' + cf, '--prev', was, '--config-out', cf, '--out', cj]))
        cond = {'file': cj, 'states': c['states'], 'added': c['added']}
        rows = load(cj) or []; rage = next((r for r in rows if r['var'] == 'multiplierRage' and r['state'] == 'on' and not r.get('off_by_player')), None)
        if rage:   # where the analysis filled this in, it is the build's own maximum: only Path of Building knows every source of it
            n = int(ask('maxrage.py'))
            if n: rage['max'] = n
            if n and rage.get('assumed'): rage['value'] = n
            if n: count(rows, 'multiplierRage', rage['value']); full['rage'] = float(rage['value'] or 0) >= n
        cfg = open(cf, encoding='utf-8').read()
        if c['added'] or c.get('removed') or full.get('rage'):
            q = prep(group, src, 'check with conditions')
            if not q.get('stable'): raise Stop('the build is UNSTABLE in Path of Building once its own conditions are on: check %s (SKILL.md step 3)' % ', '.join(c['added']))
        if rage and rage.get('spent_by'):   # more Rage spent than made does not stay up: only known with the charges in, which decide how often the skill is used
            try: rk = json.loads(subprocess.run([py, '-X', 'utf8', os.path.join(HERE, 'ragekept.py'), '--build', os.path.join(B, 'build.xml'), '--group', group, '--tree', T], capture_output=True, text=True, timeout=180, **({'creationflags': 0x08000000} if os.name == 'nt' else {})).stdout.strip().splitlines()[-1])
            except Exception: rk = {}
            off_ = spends(rows, rk) is False; json.dump(rows, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            if off_:
                w = json.load(open(cf, encoding='utf-8')); w.pop('multiplierRage', None); json.dump(w, open(cf, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); cfg = open(cf, encoding='utf-8').read(); full['rage'] = False; cond['added'] = [v for v in cond['added'] if v != 'multiplierRage']; cond['states']['on'].remove('multiplierRage'); cond['states']['sometimes'].append('multiplierRage')
                rows.sort(key=lambda r: {'on': 0, 'auto': 1, 'sometimes': 2}.get(r['state'], 3)); json.dump(rows, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); q = prep(group, src, 'check without Rage')
    save(config=cf, conditions=cond)
    # passives Path of Building drops on load: their stats go back in as custom modifiers, as SKILL.md step 3 says
    t = time.time(); d = subprocess.run([py, os.path.join(HERE, 'dropped_nodes.py'), '--build', os.path.join(B, 'build.xml'), '--tree', T, '--group', group], capture_output=True, text=True, encoding='utf-8', errors='replace')
    S['seconds']['Checking the build'] += round(time.time() - t)
    try: drop = json.loads(d.stdout)
    except Exception: drop = {'error': (d.stderr or '')[-300:]}
    # and the ones it takes but cannot read, in words it can (treepath.py: Solaris' Wrath only works on skills that spend Frenzy Charges)
    from treepath import Tree, fill, lines_for, main_skill, skill_text
    bx = open(os.path.join(B, 'build.xml'), encoding='utf-8', errors='replace').read(); text = skill_text(main_skill(bx, group)); TP = Tree(T)
    lost = [s for n in drop.get('dropped', []) for s in lines_for(n.get('stats'), text)]; unread = fill(bx, TP, group, readd=False) != bx
    if lost or unread:
        drop['note'] = 'not added back yet: add their stats as a CustomModifierBlock, then run prep and the modules again (SKILL.md step 3)'
        try:
            x = dec(open(code, encoding='utf-8').read()); i = re.search(r'activeConfigSet="([^"]*)"', x); s = x.find('<ConfigSet id="%s"' % i.group(1)) if i else x.find('<ConfigSet'); s = x.find('<ConfigSet') if s < 0 else s; at = x.find('</ConfigSet>', s)
            if s >= 0 and at >= 0:
                esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
                src2 = ['--xml', put('code_plus.xml', fill(x[:at] + ('<CustomModifierBlock enabled="true" title="Passives Path of Building drops">\n' + '\n'.join(map(esc, lost)) + '\n</CustomModifierBlock>' if lost else '') + x[at:], TP, group, readd=False))]; q2 = prep(group, src2, 'dropped passives')
                if q2.get('stable'): q = q2; src = src2; drop['added'] = True; drop['note'] = 'their stats are already back in as a CustomModifierBlock: keep customMods in --audit-keep'
                else: prep(group, src, 'build check')
        except Stop: prep(group, src, 'build check')
    # Shock counts once the hits keep a boss Shocked nearly all the time: only known now, with every passive back in
    if cond:
        rows = load(cj) or []; row = next((r for r in rows if r['var'] == 'conditionEnemyShocked'), None); up = 0 if row and row.get('off_by_player') else ask('shocked.py')
        if row and up and not row.get('off_by_player'): row['share'] = round(up, 3)   # how much of the fight it is held, for sway.py: the bar is our own choice
        if up >= knobs.BAR:
            if not row: row = {'var': 'conditionEnemyShocked', 'label': 'Is the enemy Shocked', 'by': [ms['skill']]}; rows.insert(0, row)
            row.update(value=True, state='on', share=round(up, 3), why='Your hits keep a boss Shocked about %d%% of the time' % round(up * 100))
            had = json.loads(cfg).get('conditionEnemyShocked')
            if not had: row['assumed'] = True
            rows.sort(key=lambda r: r['state'] != 'on'); count(rows, 'conditionEnemyShocked', True); cfg = open(cf, encoding='utf-8').read()
            new_ = [] if had else ['conditionEnemyShocked']
            # Exposure that does not expire on a boss with an elemental ailment (Aspect of the Sisters): the Shock above holds it, so it counts as well
            for r in lasting(rows, row, up):
                if not json.loads(cfg).get(r['var']): new_.append(r['var']); r['assumed'] = True
            if any(r.get('lasting') and r['state'] == 'on' for r in rows):
                rows.sort(key=lambda r: r['state'] != 'on')
                for r in rows:
                    if r.get('lasting') and r['state'] == 'on': count(rows, r['var'], True)
                cfg = open(cf, encoding='utf-8').read()
            if new_: q = prep(group, src, 'check with Shock'); cond['added'] += new_
        elif row and row.get('share'): json.dump(rows, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # a Banner counts once the build fills its Glory as fast as it runs out: the attack rate decides, so this comes last (owner, 27 Dec 2026)
    if cond:
        rows = load(cj) or []
        if any(r['var'] == 'bannerPlanted' for r in rows):
            try: bn = json.loads(subprocess.run([py, '-X', 'utf8', os.path.join(HERE, 'banner.py'), '--build', os.path.join(B, 'build.xml'), '--group', group, '--tree', T], capture_output=True, text=True, timeout=180, **({'creationflags': 0x08000000} if os.name == 'nt' else {})).stdout.strip().splitlines()[-1])
            except Exception: bn = {}
            had = json.loads(cfg).get('bannerPlanted'); v_ = planted(rows, bn)
            if v_ and not had: next(r for r in rows if r['var'] == 'bannerPlanted')['assumed'] = True
            if v_ is None and any(r.get('share') is not None for r in rows if r['var'] == 'bannerPlanted'): json.dump(rows, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            if v_ is not None:
                rows.sort(key=lambda r: r['state'] != 'on'); count(rows, 'bannerPlanted', v_)
                if not v_:   # off again, as if it had never been set
                    w = json.load(open(cf, encoding='utf-8')); w.pop('bannerPlanted', None); json.dump(w, open(cf, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
                cfg = open(cf, encoding='utf-8').read()
                if bool(had) != bool(v_): q = prep(group, src, 'check with Banner'); cond['added'] += ['bannerPlanted'] if v_ else []
                rage = next((r for r in rows if r['var'] == 'multiplierRage' and r['state'] == 'on' and r.get('assumed')), None)
                n = int(ask('maxrage.py')) if v_ and rage else 0   # a planted Banner is a Glory skill used, which can raise the maximum
                if n and n != rage.get('value'): rage['value'] = rage['max'] = n; count(rows, 'multiplierRage', n); cfg = open(cf, encoding='utf-8').read(); full['rage'] = True; q = prep(group, src, 'check with Rage')
    ch, sect, slots = {'sections': ['all'], 'full': True}, 'all', []
    if R.get('mode') == 'smart' and pc and prev.get('plan'):
        ks = json.dumps(sorted([k, v] for k, v in json.loads(cfg).items()), separators=(',', ':'), ensure_ascii=False)
        c = ['changes.py', '--tree', T, '--code-file', plain, '--prev-code-file', pc, '--config-hash', fnv(ks), '--prev-config-hash', prev.get('config_hash') or fnv('[]')]
        if R.get('budget_div'): c += ['--budget', str(R['budget_div'])]
        if prev.get('budget_used'): c += ['--prev-budget', str(prev['budget_used'])]
        ch = last(run('Checking the build', c)); slots = ch.get('slots') or []
        sect = 'all' if ch.get('full') else ','.join(ch.get('sections') or []) or 'overview'
    if last_skill and prev.get('plan') and ms['skill'].lower() != last_skill.lower():   # the saved plan was for another skill
        ch, sect, slots = {'sections': ['all'], 'full': True, 'reasons': {'all': 'the main skill is now %s (last time %s)' % (ms['skill'], last_skill)}}, 'all', []
    if AUTO and sect != 'all' and len(glob.glob(os.path.join(M, 'w_*.json'))) < 8: sect, slots = 'all', []   # nothing from an earlier run to choose from
    au_ = q.get('audit_after_swaps') or q.get('audit_first') or []   # the sheet, boss DPS, EHP: the build as it is measured from here on
    if len(au_) > 2 and au_[1] and au_[2]: EARLY.update(skill=ms.get('skill') or '', sheet=au_[0], counts=[r['label'] for r in (load(cond['file']) or [] if cond else []) if r.get('state') == 'on' and (r.get('value') is True or r['var'] == 'multiplierRage' and r.get('value'))][:6])
    if EARLY and not EARLY['counts']: EARLY.update(dps=au_[1], ehp=au_[2])   # this audit strips what the analysis counts as up (Frenzy Charges, a Banner): with any of it, autoplan.py gives the numbers once they are measured that way
    progress('Measuring your build', 2)
    save(stage='Measuring', prep={k: q.get(k) for k in ('fixes', 'quest_keys_unread', 'drift_pct', 'skill_groups')}, dropped=drop, changes=ch)
    watch.update(since=time.time() - 1, mods=M)
    env = {'TREE': T, 'SECTIONS': sect}
    if any('rune' in f for f in q.get('fixes') or []): env['NO_RUNES'] = '1'
    run('Measuring', ['run_modules.py', P, os.path.join(B, 'build.xml'), M, group, str(R.get('budget_div') or 100)] + (slots if sect != 'all' else []), env)
    for n in ('build.xml', 'build_all_on.xml'):
        f = os.path.join(B, n)
        if os.path.exists(f): open(os.path.join(M, 'build_used.xml' if n == 'build.xml' else n), 'w', encoding='utf-8').write(open(f, encoding='utf-8').read())
    lj = os.path.join(M, 'load.json'); L_ = load(lj)
    if L_ and BEAST.match(str(ms.get('skill') or '').lower()) and L_.get('main_skill') != ms['skill']: L_['main_skill'] = ms['skill']; json.dump(L_, open(lj, 'w', encoding='utf-8'), ensure_ascii=False)   # the companion that was measured, not the last one in the list
    s = load(os.path.join(M, 'run_summary.json')) or {}
    k = {'digest': os.path.join(M, 'digest.txt'), 'modules': {x: s.get(x) for x in ('sections', 'workers', 'seconds', 'failed')}, 'ran_modules': len(s.get('ran') or []), 'reused': len(s.get('reused') or []), 'budget_div': R.get('budget_div')}
    watch['mods'] = None
    lp = prices('lineage_prices', D); k['uniq_prices'] = prices('uniq_prices', D); k['cur_prices'] = prices('cr_prices', D); k['top_builds'] = prices('top_builds', D)
    if os.path.exists(lp) and R.get('budget_div'):   # without Claude, trade links wait until it is known which gems are in the result (autoplan.py): each one is a search on the trade site
        try: open(os.path.join(M, 'lineage.txt'), 'w', encoding='utf-8').write(run('Measuring', ['lineage.py', '--mods', M, '--prices', lp, '--budget', str(R['budget_div'])] + ([] if AUTO else ['--poe2', P]))); k['lineage'] = os.path.join(M, 'lineage.txt')
        except Stop as x: k['lineage'] = str(x)[:300]
    save(**k)
    return P, py, os.path.join(B, 'build.xml'), T, group, cf, code, opt, D

def behind(P, py, xml, T, group, cf, code, opt, D):
    """The what-ifs and live figures without the plan's upgrades, kept in memo.db. measure_all.py waits while `behind` is fresh."""
    flag = os.path.join(D, 'behind'); on = [1]
    def tick():
        while on:
            try: open(flag, 'w').write(now())
            except OSError: pass
            time.sleep(4)
    threading.Thread(target=tick, daemon=True).start(); t = time.time(); ok = []
    n = cores.side(); env = dict(os.environ, POE2_MEMO=D)
    if any(r['var'] == 'bannerPlanted' and r['state'] == 'on' for r in load(os.path.join(D, 'conditions.json')) or []): env['POE2BRAIN_AUDIT_KEEP'] = 'bannerPlanted'   # live.py measures with it up, as the plan does
    none = os.path.join(D, 'behind_plan.json'); open(none, 'w').write('{"rows": [], "steps": [], "alone": []}')
    par = lambda pre, script: [py, '-X', 'utf8', os.path.join(HERE, 'par_run.py'), str(n), '1400', pre, group, os.path.join(HERE, script)]
    try:
        for name, c in (('what-ifs', par('wif=' + xml, 'whatif.py') + ['--poe2', os.path.dirname(os.path.dirname(os.path.dirname(P))), '--slot', 'wif', '--build', xml, '--configopts', opt, '--config-json', '@' + cf, '--code-file', code]),
                        ('live figures', par('-', 'live.py') + ['--poe2', P, '--xml', xml, '--tree', T, '--group', group, '--plan', none])):
            with open(os.path.join(D, 'behind.log'), 'w' if not ok else 'a', encoding='utf-8') as o:
                r = subprocess.run(c + ['--out', os.path.join(D, 'behind_out.json')], stdout=o, stderr=subprocess.STDOUT, env=env, cwd=D, timeout=1500)
            ok.append(name + ('' if r.returncode == 0 else ' FAILED'))
    finally:
        on.clear(); time.sleep(0.1)
        for f in (flag, none, os.path.join(D, 'behind_out.json')):
            try: os.remove(f)
            except OSError: pass
        timelog.log(D, 'head start', time.time() - t, ', '.join(ok) + ' (while Claude plans)', by='behind')

if not (A.request or A.setup): sys.exit(__doc__)
os.makedirs(os.path.dirname(OUT), exist_ok=True); save()
threading.Thread(target=beats, daemon=True).start()
def auto(more):
    '''the rest of the analysis without Claude; on a PC with room for it, the what-ifs that do not depend on the plan start beside it'''
    save(stage='Choosing upgrades'); side = None
    if (os.cpu_count() or 2) >= 6: side = threading.Thread(target=lambda: behind(*more), daemon=True); side.start(); time.sleep(0.5)
    print(run('Choosing', ['autoplan.py', '--ahead', OUT, '--request', os.path.abspath(A.request), '--out', os.path.dirname(OUT)]), flush=True)
try:
    more = main()
    if AUTO: auto(more); more = None
    save(state='ready', stage='Ready', took=round(time.time() - T0)); timelog.log(RUN, 'ready for Claude') if RUN and not AUTO else None
except Exception as x:
    why = str(x) if isinstance(x, Stop) else '%s: %s' % (type(x).__name__, x)
    try: print(why, flush=True)
    except OSError: pass
    last_word(state='failed', error=why[-900:], took=round(time.time() - T0))
    try: timelog.log(RUN, 'STOPPED', 0, re.sub(r'\s+', ' ', why)[-400:]) if RUN else None
    except OSError: pass
    sys.exit(1)   # the app keeps this as ahead.log
if more:
    try: behind(*more)
    except Exception as x: print('head start: %s: %s' % (type(x).__name__, x), flush=True)   # only a head start: measure_all.py does it all then
