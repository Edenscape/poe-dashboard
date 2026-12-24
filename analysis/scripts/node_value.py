#!/usr/bin/env python3
"""node_value.py: what giving up a passive costs, under every condition PoB can model, before calling it idle.

usage: node_value.py --poe2 <poe2> --xml build.xml --tree <pob>/src/TreeData/1_0/tree.json --group 7 \
         --ids 1420,20414 [--counts top_counts.json --top-n 55] --out node_value.json

For each id: the removable branch (the node plus the travel nodes that only lead to it), whether removing it cuts
the tree, and its value three ways, each on a fresh load:
  sheet       the build's own config (conditions as the player set them)
  sustainable the boss setup poe2brain audits (conditions stripped)
  per flag    sheet DPS/EHP with each relevant PoB condition switched on (stealth, parry, frenzy, full life, ...)
plus, with --counts, how many of the top builds take it.
A node is only "free to respec" when all three are zero AND it is not a stat PoB cannot score (area of effect,
movement speed, parried debuff, ailment and charge generation, utility). Otherwise the row must say what it trades.
"""
import argparse, json, os, re, subprocess, collections, sys
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from fresh import exe, load_path, tmp
import bench
here = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
for k in ('--poe2', '--xml', '--tree', '--ids', '--out'): ap.add_argument(k, required=True)
ap.add_argument('--group'); ap.add_argument('--counts'); ap.add_argument('--top-n', type=int, default=0)
a = ap.parse_args()
X0 = open(a.xml, encoding='utf-8').read()
T = json.load(open(a.tree))['nodes']
CLS = (re.search(r'<Build [^>]*className="([^"]*)"', X0) or [None, ''])[1]
def node(i):  # a switchable node shows its class's version (63064 is From the Shadows for a Shadow)
    n = dict(T.get(str(i), {})); o = (n.get('options') or {}).get(CLS)
    if o: n.update(name=o.get('name', n.get('name')), stats=o.get('stats', n.get('stats', [])))
    return n
alloc = set(int(i) for i in re.search(r'<Spec [^>]*nodes="([^"]*)"', X0).group(1).split(',') if i)
adj = collections.defaultdict(set)
for k, v in T.items():
    for c in v.get('connections', []):
        adj[int(k)].add(int(c['id'])); adj[int(c['id'])].add(int(k))
counts = {int(k): v for k, v in json.load(open(a.counts)).items()} if a.counts else {}
# conditions PoB can switch on that commonly gate a node's value
FLAGS = {'stealth': {'conditionInStealth': True, 'conditionStealthBrokenRecently': True}, 'parry': {'parryActive': True},
         'frenzy': {'useFrenzyCharges': True}, 'full life': {'conditionFullLife': True}, 'low life': {'conditionLowLife': True},
         'frozen': {'conditionEnemyFrozen': True}, 'shocked': {'conditionEnemyShocked': True}, 'ignited': {'conditionEnemyIgnited': True},
         'hit recently': {'conditionHitRecently': True}, 'killed recently': {'conditionKilledRecently': True}}
UNSCORED = re.compile(r'area of effect|movement speed|parried|stun|ailment threshold|duration|charges? gained|chance to gain|mana regeneration|light radius|rarity|quantity', re.I)

def branch(nid):
    S = set(alloc); out = [nid]; S.discard(nid); cur = nid
    nb = [m for m in adj[cur] if m in S]
    while len(nb) == 1:
        m = nb[0]; v = T.get(str(m), {})
        if v.get('isNotable') or v.get('isKeystone') or 'classesStart' in v or v.get('isJewelSocket') or v.get('ascendancyName') \
           or len([q for q in adj[m] if q in S]) != 1: break
        out.append(m); S.discard(m); cur = m; nb = [q for q in adj[cur] if q in S]
    return out
def setcfg(x, kv):
    i = x.index('<ConfigSet'); j = x.index('>', i) + 1
    for k, v in kv.items():
        x = re.sub(r'<Input name="%s"[^>]*/>\n?' % re.escape(k), '', x)
        x = x[:j] + '\n<Input name="%s" boolean="%s"/>' % (k, 'true' if v else 'false') + x[j:]
    return x
def drop(x, ids):
    m = re.search(r'(<Spec [^>]*? nodes=")([^"]*)(")', x); keep = [i for i in m.group(2).split(',') if i and int(i) not in ids]
    return x[:m.start(2)] + ','.join(keep) + x[m.end(2):]
def sheet_now(x, tag):
    p = tmp('nv_%s.xml' % tag); open(p, 'w', encoding='utf-8').write(x)
    subprocess.run([sys.executable, '-X', 'utf8', os.path.join(here, 'fresh.py'), a.poe2, p, 'nv' + tag] + ([a.group] if a.group else []), check=True)
    L = json.load(open(load_path('nv' + tag), encoding='utf-8')); return L['combined_dps'], L['total_ehp']
def sustain_now(x, tag):
    p = tmp('nvs_%s.xml' % tag); open(p, 'w', encoding='utf-8').write(x)
    subprocess.run([sys.executable, '-X', 'utf8', os.path.join(here, 'fresh.py'), a.poe2, p, 'nvs' + tag] + ([a.group] if a.group else []), check=True)
    d = json.loads(subprocess.run([exe(a.poe2), 'pob', 'audit', '--slot', 'nvs' + tag, '--json', '--full'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300).stdout)
    s = d['sustainable_pinnacle_stats']; return s['effective_dps'], s['total_ehp']
# two passes: the first only notes which builds are asked for, bench.py measures them together, the second works with the answers
ASK, GOT = {}, None
def ask(kind, x, tag, slow):
    k = (kind, x)
    if GOT is None: ASK[k] = 1; return 1.0, 1.0
    return GOT[k] if GOT.get(k) else slow(x, tag)
def sheet(x, tag): return ask('load', x, tag, sheet_now)
def sustain(x, tag): return ask('audit', x, tag, sustain_now)
pc = lambda n, b: round((n / b - 1) * 100, 1) if b else 0.0
def cut(ids):
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(here, 'treecheck.py'), a.xml, a.tree, 'x:' + ','.join(map(str, ids))], capture_output=True, text=True, encoding='utf-8', errors='replace')
    try: return any(v for t in json.loads(r.stdout)['tests'].values() for v in t.values())  # orphaned nodes per weapon set
    except Exception: return True
CUT = {}
def cut_once(ids):
    k = tuple(ids)
    if k not in CUT: CUT[k] = cut(ids)
    return CUT[k]
def work():
    base_sheet, base_sus = sheet(X0, 'b'), sustain(X0, 'b')
    flag_base = {f: sheet(setcfg(X0, kv), 'f' + str(n)) for n, (f, kv) in enumerate(FLAGS.items())}
    rows = []
    for nid in [int(i) for i in a.ids.split(',')]:
        br = branch(nid); n = node(nid); stats = n.get('stats', [])
        row = {'id': nid, 'name': n.get('name'), 'stats': stats, 'branch': br, 'points': len(br)}
        if counts: row['top_pct'] = round(100 * counts.get(nid, 0) / max(a.top_n, 1))
        if cut_once(br): row['cuts_tree'] = True; rows.append(row); continue
        x = drop(X0, set(br)); s = sheet(x, 'n%d' % nid); u = sustain(x, 'n%d' % nid)
        row.update(sheet_dps=pc(s[0], base_sheet[0]), sheet_ehp=pc(s[1], base_sheet[1]), sus_dps=pc(u[0], base_sus[0]), sus_ehp=pc(u[1], base_sus[1]))
        row['flags'] = {}
        for k, (f, kv) in enumerate(FLAGS.items()):
            fb = flag_base[f]; fs = sheet(setcfg(x, kv), 'n%df%d' % (nid, k))
            if abs(pc(fs[0], fb[0])) >= 0.5 or abs(pc(fs[1], fb[1])) >= 0.5: row['flags'][f] = [pc(fs[0], fb[0]), pc(fs[1], fb[1])]
        zero = all(abs(row[k]) < 0.5 for k in ('sheet_dps', 'sheet_ehp', 'sus_dps', 'sus_ehp')) and not row['flags']
        row['unscored_stats'] = [t for t in stats if UNSCORED.search(t)]
        row['verdict'] = ('free' if zero and not row['unscored_stats'] else 'trade-off: ' + ('PoB cannot score ' + '; '.join(row['unscored_stats']) if zero else 'has measured value'))
        rows.append(row)
    return rows
work(); L = list(ASK)
R = bench.measure(a.poe2, [{'x': x, 'kind': k} for k, x in L], a.group)
GOT = {k: ((r['dps'], r['ehp']) if k[0] == 'load' else (r['sus_exact'], r['ehp_exact'])) for k, r in zip(L, R) if r}
rows = work()
for row in rows: print(json.dumps(row, ensure_ascii=False), flush=True)
json.dump(rows, open(a.out, 'w'), indent=1, ensure_ascii=False)
