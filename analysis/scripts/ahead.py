#!/usr/bin/env python3
"""ahead.py: the part of an analysis that needs no Claude. The dashboard's desktop app starts it when the player presses
"Run the deep analysis", so the download, the build check and every measurement are under way before Claude has read the guide.

  ahead.py --setup <state.json>              only get the tools ready (the "Get ready" button): engine.py
  ahead.py --request <analyses/<id>/request.json>
                                             engine.py, prep_build.py, conditions.py, dropped_nodes.py, changes.py (refresh), run_modules.py, lineage.py
  ahead.py --wait <analyses/<id>>            for Claude: waits until that is done (at most --max seconds, default 540; run it again if
                                             it says "still running") and prints what is ready, or what failed and has to be done by hand

State: <analyses/<id>>/ahead.json {state: running|ready|failed, stage, done, total, at, pid, ...}. Everything it makes is in
<work>/runs/<id>/ (code.txt, prev.txt, build/, mods/), where <work> is ~/poe2-analysis, as SKILL.md says. Runs on any OS."""
import argparse, base64, glob, json, os, re, subprocess, sys, threading, time, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time()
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
def beat():
    while S['state'] == 'running':
        k = {}
        if watch['mods']:
            k['done'] = sum(1 for f in glob.glob(os.path.join(watch['mods'], '*.err')) if os.path.getmtime(f) >= watch['since'])
            t = load(os.path.join(watch['mods'], '_total.json')); k['total'] = (t or {}).get('total', 0) if (t or {}).get('at', 0) >= watch['since'] else 0
        if S['state'] == 'running': save(**k)
        time.sleep(4)
class Stop(Exception): pass
def run(name, args, env=None, ok=(0,)):
    t = time.time(); p = subprocess.run(PY + [os.path.join(HERE, args[0])] + args[1:], capture_output=True, text=True, encoding='utf-8', errors='replace', env=dict(os.environ, **(env or {})))
    S['seconds'][name] = S['seconds'].get(name, 0) + round(time.time() - t)
    if p.returncode not in ok: raise Stop('%s failed: %s' % (args[0], ((p.stdout or '')[-400:] + (p.stderr or '')[-600:]).strip()))
    return p.stdout
last = lambda s: json.loads([l for l in s.strip().splitlines() if l.startswith('{')][-1])
def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
def pick_group(xml, want):
    """The main skill's group. The player's choice (request main_skill) when it names a damage skill in the build; else
    Path of Building's selected group when that is a damage skill; else the damage group with the most supports. Granted skills
    (a tree, weapon or Thorns source) and buffs, banners, cries, curses and auras (references/not_main_skills.json) never count.
    Returns (group, tied groups) - ties are measured by the caller."""
    import html
    try: no = set(json.load(open(os.path.join(os.path.dirname(HERE), 'references', 'not_main_skills.json'), encoding='utf-8')))
    except Exception: no = set()
    sets = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', xml); body = xml
    if sets:
        m = re.search(r'<SkillSet [^>]*id="%s"[^>]*>(.*?)</SkillSet>' % sets.group(1), xml, re.S)
        if m: body = m.group(1)
    groups = []
    for i, m in enumerate(re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', body, re.S), 1):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
        gems = [dict(re.findall(r'(\w+)="([^"]*)"', g)) for g in re.findall(r'<Gem ([^>]*)/?>', m.group(2))]
        names = [html.unescape(g.get('nameSpec') or '') for g in gems if g.get('nameSpec')]
        act = [n for n, g in zip(names, gems) if 'Support' not in (g.get('skillId') or '') and 'SupportGem' not in (g.get('gemId') or '')]
        asc = any('Ascendancy' in (g.get('gemId') or '') for g in gems[:1])  # an ascendancy's own skill: granted
        groups.append({'i': i, 'on': a.get('enabled') != 'false', 'src': a.get('source') or ('asc' if asc else ''), 'act': act, 'sup': len(names) - len(act)})
    ok = [g for g in groups if g['on'] and not g['src'] and g['act'] and g['act'][0] not in no]
    if want:
        hit = [g for g in ok if want.strip().lower() in (n.lower() for n in g['act'])]
        if hit: return str(hit[0]['i']), []
    sel = re.search(r'<Build [^>]*mainSocketGroup="(\d+)"', xml)
    if sel and any(str(g['i']) == sel.group(1) and g['sup'] for g in ok): return sel.group(1), []
    if not ok: return (sel.group(1) if sel else '1'), []
    top = max(g['sup'] for g in ok); tied = [str(g['i']) for g in ok if g['sup'] == top]
    return tied[0], tied if len(tied) > 1 else []
def fnv(s):
    h = 0x811c9dc5
    b = s.encode('utf-16-le')
    for i in range(0, len(b), 2): h = ((h ^ (b[i] | b[i + 1] << 8)) * 16777619) & 0xffffffff
    return '%08x' % h

def main():
    try: e = last(run('Getting the tools ready', ['engine.py', '--work', W], ok=(0, 1)))
    except Stop: raise
    if e['failed']: raise Stop('setting up: ' + e['failed'] + ' (logs in ' + W + ')')
    save(poe2=e['poe2'], tree=e['tree'], work=W, engine='poe2brain %s, Path of Building %s' % (e['poe2brain'], e['pob']))
    if A.setup: return
    R = load(A.request); D = os.path.join(W, 'runs', R['id']); B = os.path.join(D, 'build'); M = os.path.join(D, 'mods')
    os.makedirs(B, exist_ok=True); os.makedirs(M, exist_ok=True)
    put = lambda n, t: (open(os.path.join(D, n), 'w', encoding='utf-8', newline='').write(t), os.path.join(D, n))[1]
    code = put('code.txt', R['code'].strip()); prev = R.get('previous') or {}
    pc = put('prev.txt', prev['code_analysed'].strip()) if prev.get('code_analysed') else None
    cfg = R.get('config_json') or '{}'; cf = put('config.json', cfg); off = ','.join(R.get('buffs_off') or [])
    group, tied = pick_group(dec(R['code']), R.get('main_skill') or '')
    P, T = e['poe2'], e['tree']; py = os.path.join(os.path.dirname(P), 'python.exe' if os.name == 'nt' else 'python')
    save(stage='Checking the build', dir=D, build=os.path.join(B, 'build.xml'), mods=M, code_file=code, prev_code_file=pc, skill_group=int(group))
    def prep(g, src):
        run('Checking the build', ['prep_build.py', '--poe2', P, '--out', B] + src + (['--prev-code-file', pc] if pc else []) + ['--skill-group', str(g), '--config-json', '@' + cf] + (['--buffs-off', off] if off else []), ok=(0, 1, 2, 3))
        return load(os.path.join(B, 'prep.json')) or {}
    if tied:  # two damage skills with as many supports: measure each and keep the one that does the most damage
        best = None
        for g in tied:
            q = prep(g, ['--code-file', code]); d = ((q.get('load') or {}).get('combined_dps') or 0) if q else 0
            if best is None or d > best[1]: best = (g, d)
        group = best[0]; save(skill_group=int(group), main_skill_tied=tied)
    q = prep(group, ['--code-file', code])
    if not q: raise Stop('prep_build.py wrote no prep.json')
    if not q.get('stable'): raise Stop('the build is UNSTABLE in Path of Building (drift %s%%): bisect its items first (SKILL.md step 3)' % q.get('drift_pct'))
    # the combat conditions this build makes by itself go into the config before anything is measured (SKILL.md step 3)
    opt = os.path.join(os.path.dirname(HERE), 'configopts.json'); cond = None
    if os.path.exists(opt):
        was = put('prev_doc.json', json.dumps({'analysis': {'detail': {'conditions': prev.get('conditions') or []}}})); cj = os.path.join(D, 'conditions.json')
        c = json.loads(run('Checking the build', ['conditions.py', '--build', os.path.join(B, 'build.xml'), '--tree', T, '--group', group, '--configopts', opt, '--config-json', '@' + cf, '--prev', was, '--config-out', cf, '--out', cj]))
        cond = {'file': cj, 'states': c['states'], 'added': c['added']}
        cfg = open(cf, encoding='utf-8').read()
        if c['added']:
            q = prep(group, ['--code-file', code])
            if not q.get('stable'): raise Stop('the build is UNSTABLE in Path of Building once its own conditions are on: check %s (SKILL.md step 3)' % ', '.join(c['added']))
    save(config=cf, conditions=cond)
    # passives Path of Building drops on load: their stats go back in as custom modifiers, as SKILL.md step 3 says
    t = time.time(); d = subprocess.run([py, os.path.join(HERE, 'dropped_nodes.py'), '--build', os.path.join(B, 'build.xml'), '--tree', T, '--group', group], capture_output=True, text=True, encoding='utf-8', errors='replace')
    S['seconds']['Checking the build'] += round(time.time() - t)
    try: drop = json.loads(d.stdout)
    except Exception: drop = {'error': (d.stderr or '')[-300:]}
    if [n for n in drop.get('dropped', []) if n.get('stats')]:
        drop['note'] = 'not added back yet: add their stats as a CustomModifierBlock, then run prep and the modules again (SKILL.md step 3)'
    ch, sect, slots = {'sections': ['all'], 'full': True}, 'all', []
    if R.get('mode') == 'smart' and pc and prev.get('plan'):
        ks = json.dumps(sorted([k, v] for k, v in json.loads(cfg).items()), separators=(',', ':'), ensure_ascii=False)
        c = ['changes.py', '--code-file', code, '--prev-code-file', pc, '--config-hash', fnv(ks), '--prev-config-hash', prev.get('config_hash') or fnv('[]')]
        if R.get('budget_div'): c += ['--budget', str(R['budget_div'])]
        if prev.get('budget_used'): c += ['--prev-budget', str(prev['budget_used'])]
        ch = last(run('Checking the build', c)); slots = ch.get('slots') or []
        sect = 'all' if ch.get('full') else ','.join(ch.get('sections') or []) or 'overview'
    save(stage='Measuring', prep={k: q.get(k) for k in ('fixes', 'quest_keys_unread', 'drift_pct', 'skill_groups')}, main_skill=(q.get('skill_groups') or {}).get(group), dropped=drop, changes=ch)
    watch.update(since=time.time() - 1, mods=M)
    env = {'TREE': T, 'SECTIONS': sect}
    if any('rune' in f for f in q.get('fixes') or []): env['NO_RUNES'] = '1'
    run('Measuring', ['run_modules.py', P, os.path.join(B, 'build.xml'), M, group, str(R.get('budget_div') or 100)] + (slots if sect != 'all' else []), env)
    for n in ('build.xml', 'build_all_on.xml'):
        f = os.path.join(B, n)
        if os.path.exists(f): open(os.path.join(M, 'build_used.xml' if n == 'build.xml' else n), 'w', encoding='utf-8').write(open(f, encoding='utf-8').read())
    s = load(os.path.join(M, 'run_summary.json')) or {}
    k = {'digest': os.path.join(M, 'digest.txt'), 'modules': {x: s.get(x) for x in ('sections', 'workers', 'seconds', 'failed')}, 'ran_modules': len(s.get('ran') or []), 'reused': len(s.get('reused') or []), 'budget_div': R.get('budget_div')}
    watch['mods'] = None
    prices = os.path.join(os.path.dirname(HERE), 'lineage_prices.json')
    if os.path.exists(prices) and R.get('budget_div'):
        try: open(os.path.join(M, 'lineage.txt'), 'w', encoding='utf-8').write(run('Measuring', ['lineage.py', '--mods', M, '--prices', prices, '--budget', str(R['budget_div']), '--poe2', P])); k['lineage'] = os.path.join(M, 'lineage.txt')
        except Stop as x: k['lineage'] = str(x)[:300]
    save(**k)

if not (A.request or A.setup): sys.exit(__doc__)
os.makedirs(os.path.dirname(OUT), exist_ok=True); save()
threading.Thread(target=beat, daemon=True).start()
try: main(); save(state='ready', stage='Ready', took=round(time.time() - T0))
except Stop as x: save(state='failed', error=str(x)[-900:], took=round(time.time() - T0)); sys.exit(1)
except Exception as x: save(state='failed', error='%s: %s' % (type(x).__name__, x), took=round(time.time() - T0)); sys.exit(1)
