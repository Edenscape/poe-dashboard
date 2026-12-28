#!/usr/bin/env python3
"""measure_item.py: one pasted item, measured whole in Path of Building, for "Found a drop?" in the app.

  measure_item.py --run <work>/runs/<id> --item <file with the text copied in the game> --slots "Ring 1|Ring 2" --state <file> [--key <text>]

The build is the one the last analysis measured, with the same conditions kept up (measure.json, which autoplan.py leaves in the run folder),
so the figures compare with everything else on the page. All the item's lines count at once: what adding up line by line (aqItem in
live.js) can only estimate. As there, the runes and the anoint you wear now are put on it when it has none of its own.

--state: {state: running|ready|failed, key, at, error, slots: {slot: {dps, ehp, phys (percent against what you wear), breaks: [what it leaves
short]}}, seconds}. About 10 seconds: Path of Building starts, then one build for each slot (the worn one is remembered in memo.db)."""
import argparse, html, json, os, re, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
def load(p, d=None):
    try: return json.load(open(p, encoding='utf-8-sig'))
    except Exception: return d
def clean(t):
    """the game's text as Path of Building reads it: without the advanced view's notes on each mod and the ranges beside each roll. The numbers
    are taken as the item reads them, as the page does: a catalyst or a "modifier magnitudes" line is in them already, so neither is counted again"""
    out = []
    for l in t.replace('\r', '').replace('\u2013', '-').replace('\u2212', '-').split('\n'):
        l = l.strip()
        if not l or re.match(r'^\{.*\}$', l) or re.match(r'^\([^()]*\)$', l) or re.match(r'^(Note|Price|Quality \([^)]*\)):', l) or re.search(r'modifier magnitudes', l, re.I): continue
        out.append(re.sub(r'\s+\u2014.*$', '', re.sub(r'(\d)\(-?[\d.]+--?[\d.]+\)', r'\1', l)))
    return '\n'.join(out)
NUM = re.compile(r'[+-]?\(?-?\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?\))?'); shape = lambda t: re.sub(r'\s+', ' ', NUM.sub('#', t.replace(' (Local)', ''))).strip().lower()
def tags(folder):
    """{line without its numbers: its mod tags} from Path of Building's own mod lists"""
    out = {}
    for f in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if not re.match(r'Mod(Item|Veiled|Corrupted|ItemExclusive|Implicit).*\.lua$', f): continue
        for l in open(os.path.join(folder, f), encoding='utf-8', errors='replace'):
            m = re.search(r'modTags = \{([^}]*)\}', l); g = ','.join(re.findall(r'"([^"]+)"', m[1])) if m else ''
            if g:
                for t in re.findall(r'"((?:[^"\\]|\\.)*)"', l[:m.start()].split('statOrder')[0]): out.setdefault(shape(t), g)
    return out
def tagged(t, T):
    """the item with each line's tags in front, as Path of Building's own items have them. The game's text has none, and catalysts and passives
    that raise some kinds of mods read them (28 Dec 2026: the same ring read 5% lower without)"""
    def one(l):
        g = T.get(shape(re.sub(r'\s*\((implicit|enchant|rune|crafted|fractured|desecrated|bonded|augmented)\)', '', l, flags=re.I))); return '{tags:%s}%s' % (g, l) if g else l
    return '\n'.join(one(l) if not re.match(r'[A-Z][A-Za-z ()]*:', l) else l for l in t.split('\n'))
def worn(x):
    """{slot: the item's lines} of the item set in use"""
    it = {m[1]: m[2] for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}; act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x)
    s = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % (act[1] if act else 1), x, re.S); out = {}
    for t in re.findall(r'<Slot [^>]*>', s[1] if s else ''):
        n, i = re.search(r'name="([^"]*)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in it: out[html.unescape(n[1])] = [html.unescape(l.strip()) for l in it[i[1]].split('\n') if l.strip() and not l.strip().startswith('<')]
    return out
def dressed(t, was):
    """the item with your runes and anoint on it, when it has none. The game marks a rune's line with (rune) and an anoint's with (enchant)"""
    add = []; bare = lambda l: re.sub(r'\{[^}]*\}', '', l).strip()
    if not re.search(r'\((rune|bonded)\)', t, re.I): add += [bare(l) + ' (rune)' for l in was if '{rune}' in l]
    if not re.search(r'^Allocates ', t, re.M): add += [bare(l) + ' (enchant)' for l in was if bare(l).startswith('Allocates ') and '{enchant}' in l]
    if not add: return t
    L = t.split('\n'); ils = [i for i, l in enumerate(L) if re.match(r'Item Level:', l)]
    if not ils: return t
    return '\n'.join(L[:ils[0] + 1] + ['--------'] + add + L[ils[0] + 1:])
def check(run, text, slots, scripts=HERE):
    H, S = load(os.path.join(run, 'ahead_kept.json')), load(os.path.join(run, 'measure.json'))
    if not H or not S or not os.path.exists(H.get('build') or ''): raise RuntimeError('run the deep analysis again first')
    X = open(H['build'], encoding='utf-8', errors='replace').read(); W = worn(X); t = tagged(clean(text), tags(os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src', 'Data'))); D = os.path.join(run, 'item'); os.makedirs(D, exist_ok=True)
    pf, mf = os.path.join(D, 'plan.json'), os.path.join(D, 'measured.json')
    json.dump({'skill_group': int(H['skill_group']), 'steps': [], 'alone': [{'key': s, 'slot': s, 'item': dressed(t, W.get(s) or [])} for s in slots]}, open(pf, 'w', encoding='utf-8'), ensure_ascii=False)
    env = dict(os.environ, POE2_MEMO=run, BENCH_WORKERS='1', **{k: v for k, v in S.get('env', {}).items() if isinstance(v, str)}); env.pop('BENCH_POOL', None)
    q = os.path.join(scripts, 'quick'); env['PYTHONPATH'] = os.pathsep.join(p for p in (q, env.get('PYTHONPATH')) if p)
    if os.path.exists(mf): os.remove(mf)
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(scripts, 'stack_plan.py'), '--poe2', H['poe2'], '--xml', H['build'], '--plan', pf, '--out', mf, '--tree', H['tree']], env=env, capture_output=True, text=True, encoding='utf-8', errors='replace', **({'creationflags': 0x08000000} if os.name == 'nt' else {}))
    M = load(mf)
    if r.returncode or not M: raise RuntimeError((r.stdout[-200:] + r.stderr[-600:]).strip() or 'Path of Building gave no answer')
    B = M['base']; pc = lambda a, b: round((a / b - 1) * 100, 2) if a is not None and b else 0; out = {}
    for x in M['alone']:
        if 'error' not in x: out[x['key']] = {'dps': pc(x['sus'], B['sus']), 'ehp': pc(x['ehp'], B['ehp']), 'phys': pc(x.get('phys'), B.get('phys')), 'breaks': x.get('breaks') or []}
    if not out: raise RuntimeError('Path of Building could not read this item')
    return out

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    for k in ('run', 'item', 'slots', 'state'): ap.add_argument('--' + k, required=True)
    ap.add_argument('--key', default=''); A = ap.parse_args(); T0 = time.time()
    def save(**k):
        with open(A.state + '.part', 'w', encoding='utf-8') as o: json.dump(dict({'key': A.key, 'at': now()}, **k), o, ensure_ascii=False)
        for i in range(20):   # Windows refuses to replace a file someone is reading
            try: os.replace(A.state + '.part', A.state); return
            except PermissionError: time.sleep(.05)
    save(state='running')
    try: save(state='ready', slots=check(os.path.abspath(A.run), open(A.item, encoding='utf-8').read(), [s for s in A.slots.split('|') if s]), seconds=round(time.time() - T0))
    except Exception as x: save(state='failed', error=(str(x) if isinstance(x, RuntimeError) else '%s: %s' % (type(x).__name__, x))[-600:]); sys.exit(1)
