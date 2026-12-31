"""plans.py: the same measured upgrades put together three ways: Damage, Balanced and Survival. Used by stack_plan.py, which measures each one stacked.

Every open row of plan.json (not Done, Skip or Keep) that was measured is a candidate, with its cap or price as its cost. A row may say
"needs": ["boots"], the rows that have to be in the plan with it, and "plans": false to stay out (a Temple limb, a gamble).
  dps       the most damage, down to 70% of the defence you have now
  balanced  damage and defence count the same, and neither may end lower than now
  ehp       the most defence, giving up at most 5% damage
Defence is defence.py's figure (EHP, the weakest hit, the chaos hit, thresholds and recovery), which is EHP alone for a measurement
that has nothing else. The plans still show EHP, the number a player knows, so a step also has to come out ahead on DPS and EHP alone
(defence.costs): one that only lifts what is not shown stays an idea.
room is how many supports fit without a fifth socket, which costs real money. One piece per slot, one use of every passive and point, and never over plan.json's "budget"."""
import math, re
import defence
GOALS = {'dps': ('Damage', 1.0, .1, None, math.log(.70)), 'balanced': ('Balanced', 1.0, 1.0, 0.0, 0.0), 'ehp': ('Survival', .1, 1.0, math.log(.95), None)}
OFF = {'Done', 'Skip', 'Keep'}; TRIES = 12   # how often a plan is put together again without the step that did not hold
free = lambda e: bool(e.get('set')) and not e.get('dealloc') and not e.get('points_from')   # fills a point its weapon set has open: any gain is worth it
least = lambda e, n: .0001 if free(e) else n
lg = lambda p: math.log(max(.05, 1 + (p or 0) / 100))

def candidates(plan):
    ent = {c['key']: c for c in plan.get('steps', []) + plan.get('alone', [])}; out = {}
    for i, r in enumerate(plan.get('rows') or [], 1):
        k = r.get('key')
        if k not in ent or r.get('cost') in OFF or r.get('plans') is False: continue
        out[k] = dict(e=ent[k], now=bool(r.get('do_now')), rank=i, cost=float(r.get('cap') or r.get('price') or 0), needs=[n for n in r.get('needs') or []], slot=ent[k].get('slot') or '',
                      real=bool(r.get('price')) or re.match(r'\s*Rarity:\s*UNIQUE', str(ent[k].get('item') or ''), re.I) is not None or bool(ent[k].get('gem_add') or ent[k].get('gem_swap')))   # poe.ninja has a price for these; a rare's cap is only a guess
    return {k: c for k, c in out.items() if all(n in out for n in c['needs'])}

def closure(C, k, seen=()):
    out = []
    for n in C[k]['needs']:
        if n not in seen: out += [x for x in closure(C, n, (*seen, k)) if x not in out]
    return out + [k]

def clash(a, b):
    """two changes that cannot both be made"""
    A, B = a['e'], b['e']
    if a['slot'] and a['slot'] == b['slot'] and not lines_apart(A, B): return True
    if A.get('off') and A['off'] == b['slot'] or B.get('off') and B['off'] == a['slot']: return True   # a weapon that takes both hands, and a change to what the other hand held
    if A.get('notable') and A['notable'] == B.get('notable'): return True   # the same notable twice, with points and as an anoint, counts once
    if A.get('only') and A.get('only') == B.get('only'): return True   # two answers to one question, such as what the free Spirit goes to
    ga, gb = A.get('gem_swap') or [], B.get('gem_swap') or []
    if ga and gb and (ga[0] == gb[0] or ga[1] == gb[1]): return True
    if A.get('gem_add') and A.get('gem_add') in (B.get('gem_add'), (gb or [0, 0])[1]): return True
    aa, ad, ba, bd = (set(x.get(w) or []) for x in (A, B) for w in ('alloc', 'dealloc'))
    return bool((aa | ad) & (ba | bd))
anoint = lambda e: len(e.get('replace') or []) == 1 and e['replace'][0][1].split('\n')[-1].startswith('Allocates ')
def lines_apart(A, B):
    """an anoint and a new amulet go together (stack_plan.replace_lines writes it on whatever is worn by then); two versions of one ring do not"""
    return anoint(A) != anoint(B)

def choose(C, V, goal, budget, levels, banned=(), slack=0.0, room=9):
    """the best set by the measured gains: a full search over the changes worth having for this goal"""
    _, wd, we, fd, fe = GOALS[goal]; worth = lambda k: wd * V[k][0] + we * V[k][1]
    want = [k for k in C if k not in banned and k in V and worth(k) > least(C[k]['e'], .004)]; pool = []
    for k in sorted(want, key=lambda k: -worth(k))[:18]:
        for x in closure(C, k):
            if x in banned: break
            if x not in pool: pool.append(x)
    pool = [k for k in pool if k in V and not set(closure(C, k)) & set(banned)]
    needed = {n for k in pool for n in C[k]['needs']}; pool = [k for k in pool if worth(k) > least(C[k]['e'], .004) or k in needed]
    up = [0] * (len(pool) + 1)
    for i in range(len(pool) - 1, -1, -1): up[i] = up[i + 1] + max(0, worth(pool[i]))
    best = [0.0, []]
    pts = lambda k: C[k]['e']['lv'] if 'lv' in C[k]['e'] else max(0, len(C[k]['e'].get('alloc') or []) - len(C[k]['e'].get('dealloc') or [])) if C[k]['e'].get('points_from') == 'levels' else 0
    count = [0]
    def go(i, have, money, lv, d, e, val):
        count[0] += 1
        if count[0] > 400000 or val + up[i] <= best[0] + 1e-9: return
        if i == len(pool):
            if (fd is None or d >= fd + slack - 1e-9) and (fe is None or e >= fe + slack - 1e-9) and all(set(C[k]['needs']) <= set(have) for k in have): best[0], best[1] = val, list(have)
            return
        k = pool[i]; c = C[k]
        if (not c['e'].get('gem_add') or sum(1 for h in have if C[h]['e'].get('gem_add')) < room) and money + c['cost'] <= budget + 1e-9 and lv + pts(k) <= levels and not any(clash(c, C[h]) for h in have): go(i + 1, have + [k], money + c['cost'], lv + pts(k), d + V[k][0], e + V[k][1], val + worth(k))
        go(i + 1, have, money, lv, d, e, val)
    go(0, [], 0.0, 0, 0.0, 0.0, 0.0)
    # what is left of the budget goes to the next best ideas: the search above only weighs the strongest ones against each other
    ks = best[1]; tot = lambda i: sum(V[k][i] for k in ks)
    for k in sorted((k for k in want if k not in ks), key=lambda k: -worth(k)):
        new = [x for x in closure(C, k) if x not in ks]
        if any(x in banned or x not in V or any(clash(C[x], C[h]) for h in ks) for x in new) or sum(worth(x) for x in new) <= least(C[k]['e'], .004): continue
        if sum(C[x]['cost'] for x in ks + new) > budget + 1e-9 or sum(pts(x) for x in ks + new) > levels or sum(1 for x in ks + new if C[x]['e'].get('gem_add')) > room: continue
        if (fd is not None and tot(0) + sum(V[x][0] for x in new) < fd + slack) or (fe is not None and tot(1) + sum(V[x][1] for x in new) < fe + slack): continue
        ks = ks + new
    return order(C, V, ks, worth, budget)

def order(C, V, keys, worth, budget=0):
    """what costs nothing first, then what is known to be cheap by gain per divine, then the biggest gain. A rare's cost is a guess, so it never
    decides the order. And never a change before what it needs"""
    left, out = list(keys), []
    lv = lambda k: C[k]['e'].get('points_from') == 'levels'   # levels come last: they take the longest
    while left:
        first = lambda k: not any(x != k and C[x]['slot'] and C[x]['slot'] == C[k]['slot'] and anoint(C[k]['e']) for x in left)   # the new amulet before its anoint
        ready = [k for k in left if set(C[k]['needs']) & set(keys) <= set(out) and first(k)] or left
        def key(k):
            tail = [x for x in left if k in closure(C, x)]; g = max(worth(k), *(sum(worth(y) for y in closure(C, x) if y in left) for x in tail)); c = C[k]['cost']
            sure = C[k]['real'] and c <= max(1, budget * .02)
            return (lv(k), c > 0, not sure, -g / max(1, c) if sure else -g)
        k = min(ready, key=key); left.remove(k); out.append(k)
    return out

def build(plan, base, alone, measure, legal, levels, budget, room=9, own=()):
    """measure(list of key lists) -> for each, the stacked results in order; legal(keys) -> False when the passives do not hold together
    own: the plan the headline, the summary and the findings speak of, as measured (stack_plan.py's `steps`). It is the one for the goal the plan
    names ("goal": boss fights Damage, else Balanced) and the one the page opens on, so the analysis has one plan and not two (31 Dec 2026)"""
    C = candidates(plan)
    if not C: return None
    need = [k for k in C if C[k]['needs']]; got = dict(zip(need, measure([closure(C, k) for k in need]))) if need else {}
    side = [k for k in C if C[k]['e'].get('other_set')]   # passives for a weapon set the main skill does not use: free, and in every plan
    V, bad = {}, set(side)
    for k in (k for k in C if k not in side):   # a change that needs others is worth what it adds on top of them
        if k in got:
            r = got[k]
            if any(x is None for x in r) or r[-1].get('breaks'): bad.add(k); continue
            p = r[-2]; V[k] = (math.log(max(1, r[-1]['sus']) / max(1, p['sus'])), math.log(defence.ratio(r[-1], p)))
        else:
            r = alone.get(k)
            if not r or r.get('error') or r.get('breaks'): bad.add(k); continue
            V[k] = (lg(r['dps_pct']), lg(r['def_pct'] if r.get('def_pct') is not None else r['ehp_pct']))
    out = []; pc = lambda n, x: round((n / x - 1) * 100, 1); goal = plan.get('goal') if plan.get('goal') in GOALS and own and all(s.get('key') in C and 'error' not in s for s in own) else None
    def written(g, ks, R, lost):
        """the plan as the page reads it"""
        steps, prev = [], base
        for k, r in zip(ks, R):
            steps.append({'rank': C[k]['rank'], 'key': k, 'dps': pc(r['sus'], prev['sus']), 'ehp': pc(r['ehp'], prev['ehp']), 'sus': r['sus'], 'ehp_n': r['ehp']}); prev = r
        at = next((n for n, x in enumerate(ks) if C[x]['cost'] > 0 or C[x]['e'].get('points_from') == 'levels'), len(ks))   # with what costs nothing, before the first thing that does
        for k in side:
            if not C[k]['now'] or not legal(ks + [y['key'] for y in steps if y['key'] in side] + [k]): continue
            was = steps[at - 1] if at else {'sus': base['sus'], 'ehp_n': base['ehp']}
            steps.insert(at, {'rank': C[k]['rank'], 'key': k, 'dps': 0.0, 'ehp': 0.0, 'sus': was['sus'], 'ehp_n': was['ehp_n']}); at += 1
        return {'id': g, 'name': GOALS[g][0], 'steps': steps, 'sus': prev['sus'], 'ehp': prev['ehp'], 'phys': prev.get('phys'), 'dps_pct': pc(prev['sus'], base['sus']), 'ehp_pct': pc(prev['ehp'], base['ehp']), 'cost': round(sum(C[k]['cost'] for k in ks), 2), **({'lost': list(lost.values())} if lost else {})}
    for g, (name, wd, we, fd, fe) in GOALS.items():
        if g == goal: out.append(written(g, [s['key'] for s in own], list(own), {})); continue
        ban, slack, done, lost = set(bad), 0.0, None, {}
        for _ in range(TRIES):
            ks = choose(C, V, g, budget, levels, ban, slack, room)
            if not ks: break
            if not legal(ks):   # the passives cut each other off: leave out the weakest of them
                ban.add(min((k for k in ks if C[k]['e'].get('alloc') or C[k]['e'].get('dealloc')), key=lambda k: wd * V[k][0] + we * V[k][1])); continue
            R = measure([ks])[0]; prev = base; drop = None; d = math.log(R[-1]['sus'] / base['sus']); e = math.log(defence.ratio(R[-1], base))
            for k, r in zip(ks, R):
                gain = wd * math.log(r['sus'] / prev['sus']) + we * math.log(defence.ratio(r, prev))
                now = pc(r['sus'], prev['sus']), pc(r['ehp'], prev['ehp']); short = gain < least(C[k]['e'], .002)
                if r.get('breaks') or ((short or defence.costs(*now, wd, we)) and not any(k in C[x]['needs'] for x in ks)):
                    drop = k
                    if not short and not r.get('breaks'): lost[k] = {'rank': C[k]['rank'], 'dps': now[0], 'ehp': now[1]}   # the page says so on its card
                    break
                prev = r
            if drop: ban.add(drop); continue
            done = (ks, R)
            if (fd is not None and d < fd - .003) or (fe is not None and e < fe - .003): slack += max((fd or 0) - d if fd is not None else 0, (fe or 0) - e if fe is not None else 0) + .005; done = None if _ < TRIES - 1 else done; continue
            break
        if not done: continue
        out.append(written(g, *done, lost))
    if not out: return None
    me = next((p for p in out if p['id'] == goal), None)
    for i, p in enumerate(out):   # a plan for damage that gives less of it than the main one, or one for survival, is no choice: the main one stands there as well
        if me and p is not me and (p['id'] == 'dps' and me['dps_pct'] > p['dps_pct'] or p['id'] == 'ehp' and me['ehp_pct'] > p['ehp_pct']): out[i] = dict(me, id=p['id'], name=p['name'])
    mine = {c['key'] for c in plan.get('steps', [])}; like = lambda p: len(mine & {s['key'] for s in p['steps']}) / max(1, len(mine | {s['key'] for s in p['steps']}))
    return {'budget': budget, 'default': goal or max(out, key=like)['id'], 'base': {'sus': base['sus'], 'ehp': base['ehp'], 'phys': base.get('phys')}, 'list': out}
