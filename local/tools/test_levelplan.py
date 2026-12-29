#!/usr/bin/env python3
"""test_levelplan.py <plan.json> --tree <tree.json> [--pob <Path of Building folder>]
Holds a levelling plan (analysis/scripts/levelplan.py) to what the game allows: every passive connected to the class start in the order given, no more points than the level and the quests
give, no refund between acts, no skill or support before its gem drops, no more Spirit than the act gives. Making a plan takes five to ten minutes, so this reads one that was made."""
import argparse, json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); sys.path.insert(0, os.path.join(R, 'analysis', 'scripts')); from treepath import Tree
ap = argparse.ArgumentParser(); ap.add_argument('plan'); ap.add_argument('--tree', required=True); ap.add_argument('--pob', default=os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain', 'pob2', 'PathOfBuilding-PoE2')); a = ap.parse_args()
P = json.load(open(a.plan, encoding='utf-8')); T = Tree(a.tree); bad = 0
def say(ok, what, more=''):
    global bad; bad += not ok; print('ok   ' if ok else 'WRONG', what, '' if ok else more)
start = next(k for k, v in T.n.items() if P['cls'] in (v.get('classesStart') or [])); have = {start}; root = {k for k, v in T.n.items() if v.get('ascendancyName') == P['asc'] and v.get('isAscendancyStart')}; GEM = {g: (int(t), k) for g, k, t in sorted(re.findall(r'\{\s*name = "([^"]+)",(?:(?!\n\t\}).)*?gemType = "([^"]+)"(?:(?!\n\t\}).)*?Tier = (\d+)', open(os.path.join(a.pob, 'src', 'Data', 'Gems.lua'), encoding='utf-8', errors='replace').read(), re.S), key=lambda x: int(x[2]))}
say(len(P['acts']) == 6 and [x['act'] for x in P['acts']] == [1, 2, 3, 4, 5, 6], 'six acts'); was = 0
for x in P['acts']:
    w = 'act %d, level %d' % (x['act'], x['lvl']); loose = []; before = set(have)
    for s in x['ascend'] + x['tree'] + [dict(name='small ones', ids=x['small'])]:
        for i in s['ids']:
            if not (T.adj[i] & (have | root)) or not T.open(i, have): loose.append((s['name'], i))
            have.add(i)
    say(not loose, w + ': every passive is next to one already taken', loose[:4]); main = sum(1 for n in have if not T.n[n].get('ascendancyName')) - 1; asc = sum(1 for n in have if T.n[n].get('ascendancyName') and n not in root)
    say(main <= x['points'] == x['lvl'] - 1 + 4 * x['act'] and main >= x['points'] - 1, w + ': %d points, all spent' % x['points'], main); say(asc <= (0, 0, 2, 4, 4, 4, 4)[x['act']], w + ': %d Ascendancy points' % asc)
    say(set(x['nodes']) - root == have and before <= have, w + ': nothing is refunded', len(set(x['nodes']) ^ have))
    say(GEM[x['skill']][0] <= x['gem'], w + ': %s can be cut' % x['skill'], GEM.get(x['skill'])); late = [s['name'] for s in x['supports'] if GEM[s['name']][0] > x['cut'] or GEM[s['name']][1] != 'Support']; say(not late and len(x['supports']) <= x['sockets'], w + ': %d supports, all to be had' % len(x['supports']), late)
    odd = [s['name'] for s in x['tree'] if s['top'] < 20 and (s['idle'] or T.n[s['id']].get('isKeystone')) or s['dps'] + s['ehp'] < -2 or s['top'] < 50 and re.search(r'\bdeals? no\b', s['text'], re.I)]; say(not odd, w + ': every passive has a reason, a measured one or top players', odd)
    say(sum(b['spirit'] for b in x['buffs']) <= x['spirit'], w + ': Spirit'); say(x['dps'] > was or x.get('stay'), w + ': more damage than the act before, or it says to stay with the last skill', (was, x['dps'])); was = x['dps']
say(P['acts'][-1]['skill'] == P['skill'], 'it ends on the skill asked for'); print('%d checks are wrong' % bad if bad else 'every check holds'); sys.exit(1 if bad else 0)
