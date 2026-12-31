"""sway.py: how far the plan moves when our own weights do.

The plan ranks every measured change by one sum: boss DPS, plus defence, movement speed and a rough clear figure at weights that
are our own choice (knobs.py). A top player has no reason to trust those. This module takes what the analysis already measured and
asks, for each weight moved to half and to double, and for the defence figure made two other ways, which steps would no longer
be steps and what would be tried in their place. Nothing is measured again: it costs well under a second.

  check(...)   -> {'steps', 'firm', 'tried', 'close': [{'key', 'name', 'why'}], 'swaps': [{'key', 'name', 'why'}], 'runs': [...]}
               close: steps that would be none for some weight; swaps: what would be tried as a step in their place. 'why' is the
               sentence for the row, with the weight from which it moves. 'runs' lists every weight tried with what it changed, for
               local/tools/sway_check.py, which runs the whole choosing again with that weight and compares
               Two things can move a step: autoplan.py's own picking, run again with the other weight on what was measured (one
               piece a slot, the points and the budget there are), and the score a step has to keep once it is stacked
  finding(...) one sentence for the whole plan
  bars(...)    the 90% bar for a held condition: which ones sit close enough to it that another bar would count them differently
  other(...)   what such a condition is worth: boss DPS with it counted the other way, read from the what-ifs the analysis has anyway
               (whatif.py: every setting switched alone, and how far two together land from their product). Nothing is measured for it

What it is not: a second plan, and it is a floor. The weights also decide what is looked for before anything is measured (which
lines of a piece are worth replacing, which uniques are tried), so a whole run with another weight measures other things and
moves more steps than this can see; and a step that drops out frees a slot, points or money for something else. Only a whole
run shows that: local/tools/sway_check.py, with what it found on the test builds in analysis/references/weights.md."""
import re
import defence, knobs

HIT_FIRST = {'ehp': .3, 'hit': .5, 'chaos': .1, 'stun': .1}
# (id, the knob in words, what POE2_KNOBS has to say for a whole run with it)
TRY = [('we', .5), ('we', 2.0), ('wm', .5), ('wm', 2.0), ('wc', .5), ('wc', 2.0), ('def', 'ehp'), ('def', 'hit'), ('rec', .5), ('rec', 2.0)]
LOW, HIGH = .8, .97   # the other bars tried for a held condition
g = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')

WHAT = {'we': 'defence', 'wm': 'movement speed', 'wc': 'the clear estimate'}
def env(kind, x):
    """what POE2_KNOBS has to be for a whole run with this weight"""
    if kind == 'def': return {'w': {'ehp': 1}, 'rec': 0} if x == 'ehp' else {'w': HIT_FIRST}
    return {'rec': knobs.REC * x} if kind == 'rec' else {kind: x}

def parts(r, on, w=None, rec=None):
    """(DPS%, defence%, movement speed, clear) of a measurement against the one it stands on. Defence is worked out again only for another
    make-up of the figure; as the plan had it otherwise, so that today's weights give today's score to the last digit"""
    e = r['def_pct'] if r.get('def_pct') is not None else (r.get('ehp_pct') or 0)
    if (w is not None or rec is not None) and on and defence.shared(r, on): e = defence.pct(r, on, w, rec)
    return (r.get('dps_pct') or 0, e, r.get('move_d') or 0, r.get('clear_d') or 0)

def score(r, on, K, w=None, rec=None):
    d, e, m, c = parts(r, on, w, rec); return K[0] * d + K[1] * e + K[2] * m + K[3] * c

def moved(K, kind, x):
    """the weights and the defence figure's make-up for one try: (K, w, rec)"""
    K = list(K)
    if kind in WHAT: K[{'we': 1, 'wm': 2, 'wc': 3}[kind]] *= x; return K, None, None
    if kind == 'def': return K, ({'ehp': 1} if x == 'ehp' else HIT_FIRST), (0.0 if x == 'ehp' else None)
    return K, None, knobs.REC * x

def say(kind, x, K, at=None):
    """the half sentence that names a weight tried"""
    if kind == 'def': return 'with defence judged on EHP alone' if x == 'ehp' else 'with defence judged mostly on your weakest hit'
    if kind == 'rec': return 'with life and energy shield recovery counted %s' % ('half' if x < 1 else 'double')
    i = {'we': 1, 'wm': 2, 'wc': 3}[kind]
    if at is not None and at > 0: return 'if 1%% of %s counted as %s %s%% of boss DPS (%s%% here)' % (WHAT[kind], 'less than' if x < 1 else 'more than', g(at), g(K[i]))
    return 'if %s counted %s' % (WHAT[kind], 'half' if x < 1 else 'double')

def check(steps, K, pick=None, names=None):
    """steps: the plan, in order: [{'key', 'name', 'r' (as measured on top of the steps before it), 'on' (the build before it), 'bar' (the score
    it has to keep once stacked; None: kept whatever it scores)}]; K: (WD, WE, WM, WC);
    pick(K, w, rec) -> the keys autoplan.py would send to stacking with those weights (its own picking, run again on what was measured:
    one piece a slot, the points there are, the budget); names: {key: name} for what is no step today"""
    names = names or {}; plan = [s['key'] for s in steps]; base = set(pick(K, None, None)) if pick else set(plan)
    def at(kind, x):
        """(steps that would be none, what would be tried in their place) with one weight moved"""
        K2, w, rec = moved(K, kind, x); got = set(pick(K2, w, rec)) if pick else base
        gone = [s['key'] for s in steps if (s['key'] in base and s['key'] not in got) or (s.get('bar') is not None and score(s['r'], s['on'], K, None, None) >= s['bar'] > score(s['r'], s['on'], K2, w, rec))]
        return gone, [k for k in sorted(got - base) if k not in plan]
    def edge(kind, x, k, out):
        """the weight from which k moves, between today's and the one tried, to two digits. None when it does not move one way only"""
        lo, hi = 1.0, x; side = lambda f: k in at(kind, f)[0 if out else 1]
        if side(lo) or not side(hi): return None
        for _ in range(6):
            mid = (lo + hi) / 2
            if side(mid): hi = mid
            else: lo = mid
        return K[{'we': 1, 'wm': 2, 'wc': 3}[kind]] * hi
    tries = [(k, x) for k, x in TRY if k not in ('wm', 'wc') or K[{'wm': 2, 'wc': 3}[k]]]; close, swaps, runs = {}, {}, []
    for kind, x in tries:
        gone, new = at(kind, x)
        for k, book, out in [(k, close, True) for k in gone] + [(k, swaps, False) for k in new]:
            e = book.setdefault(k, {'key': k, 'name': names.get(k) or next((s['name'] for s in steps if s['key'] == k), k), 'if': [], 'by': []})
            e['if'].append(say(kind, x, K, edge(kind, x, k, out) if kind in WHAT else None)); e['by'].append([kind, x])
        runs.append({'kind': kind, 'x': x, 'knobs': env(kind, x), 'out': gone, 'in': new})
    for e in close.values(): e['why'] = 'A close call, by our own weights: it would be no step %s.' % ', or '.join(e.pop('if')[:2])
    for e in swaps.values(): e['why'] = 'A close call, by our own weights: it would be tried as a step %s.' % ', or '.join(e.pop('if')[:2])
    return {'v': 1, 'steps': len(steps), 'firm': len(steps) - len(close), 'tried': len(tries), 'weights': {'wd': K[0], 'we': K[1], 'wm': K[2], 'wc': K[3]},
            'close': [close[k] for k in plan if k in close], 'swaps': list(swaps.values()), 'runs': runs}

SAFE_WORD = {'glass': 'Glass cannon', 'even': 'Balanced', 'tank': 'Tank'}
def finding(S, safety=None):
    """one sentence for the whole plan: what the weights are, what was tried, and how much of the plan stood. safety: the player's
    setting for what defence is worth (knobs.SAFE), said by name so that the figure reads as theirs"""
    if not S or not S['steps']: return ''
    K = S['weights']; lst = lambda L: L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1]
    what = ['1%% of defence counts as %s%% of boss DPS' % g(K['we'])] + (['1%% movement speed as %s%%' % g(K['wm'])] if K['wm'] else []) + (['1%% of the clear estimate as %s%%' % g(K['wc'])] if K['wc'] else [])
    tail = ' or double of each, or with defence judged on EHP alone or mostly on your weakest hit, '
    if safety in SAFE_WORD: t = '%s (Settings > Damage or defence: %s); the plan\'s other weights are our own choice. Here %s. At half' % ('You set what defence is worth' if safety != 'even' else 'What defence is worth is yours to set', SAFE_WORD[safety], lst(what)) + tail
    else: t = 'The plan\'s weights are our own choice: %s. At half' % lst(what) + tail
    n, c, s = S['steps'], S['close'], S['swaps']; names = lambda L: (lambda N: lst(N[:4] + (['%d more' % (len(N) - 4)] if len(N) > 4 else [])))(list(dict.fromkeys(x['name'] for x in L)))   # the same unique for two ring slots is named once
    if not c: t += 'none of the %d steps would be dropped.' % n if n > 1 else 'the one step would not be dropped.'
    else: t += '%d of the %d steps would not be %s (%s from which weight): %s.' % (len(c), n, 'one' if len(c) == 1 else 'steps', 'its row says' if len(c) == 1 else 'their rows say', names(c))
    if s: t += ' Tried %s: %s.' % ('in their place' if c else 'beside them', names(s))
    return t + ' Only what was measured is counted, and other weights would look for other things too, so more may move.'

def amount(v):
    """a DPS figure in words"""
    f = lambda x: ('%.1f' % x if x < 100 else '%.0f' % x).rstrip('0').rstrip('.') if x < 100 else '%.0f' % x
    return '%s million' % f(v / 1e6) if v >= 1e6 else '%s thousand' % f(v / 1e3) if v >= 1e4 else '%.0f' % v

def other(r, cond, whatif):
    """what boss DPS is multiplied by when the condition of row r is counted the other way (off when it counts, on when it is left out),
    with the names of what goes with it: a condition another one holds up ('rests', written by ahead.py: Exposure that only stays while
    the boss is Shocked) goes when that one does. From the what-ifs: each setting alone, times how far two together land from their
    product. Returns (factor, [names]) or None when the what-ifs cannot say (not measured, or a pair still to come)"""
    W = whatif or {}; b = (W.get('base') or {}).get('dps'); T = W.get('toggles') or []
    if not b or not r.get('var'): return None
    on = r.get('state') == 'on'; rows = [r] + ([x for x in cond or [] if x.get('rests') == r['var'] and x.get('state') == 'on' and not x.get('off_by_player')] if on else [])
    idx, f = [], 1.0
    for x in rows:
        i = next((i for i, t in enumerate(T) if t.get('var') == x['var'] and not t.get('quest') and (not t.get('value') if on else t.get('value') in (True, x.get('value')))), None)
        if i is None:
            if x['var'] in (W.get('flat') or []): continue   # tried, and it moves nothing
            return None
        if not T[i].get('dps'): return None
        idx.append(i); f *= T[i]['dps'] / b
    if not idx: return (1.0, [])
    for p in W.get('pairs') or []:
        if p[0] in idx and p[1] in idx: f *= p[2]
    name = lambda x: (lambda m: m.group(1) + ' Exposure' if m else re.sub(r'^(Is the enemy|Enemy has|Do you use|Do you have)\s+', '', str(x.get('label') or x['var'])).rstrip('?:').strip())(re.match(r'conditionEnemy(Fire|Cold|Lightning)Exposure$', x['var']))
    return f, [name(x) for x in rows[1:]]

def bars(cond, bar=None, whatif=None, now=None):
    """cond: the conditions of the boss setup; a row whose 'share' says how much of a boss fight the build holds it. Returns the
    sentence about the ones another bar would count differently, or ''. With the what-ifs (assemble.py has them, autoplan.py not yet)
    each one also says the boss DPS it stands for; now: the boss DPS of the result, when it is not the what-ifs' own base"""
    bar = knobs.BAR if bar is None else bar; out = []; nm = lambda r: {'conditionEnemyShocked': 'Shock', 'bannerPlanted': 'your planted Banner'}.get(r.get('var')) or r.get('label') or r.get('var')
    now = now or ((whatif or {}).get('base') or {}).get('dps')
    def worth(r, on):
        w = other(r, cond, whatif) if whatif and now else None
        if not w: return '' if on else ', and the Config tab shows what it adds'
        f, more = w
        if len(more) > 1 and all(m.endswith(' Exposure') for m in more): more = [m[:-9] for m in more[:-1]] + [more[-1]]   # Fire, Cold and Lightning Exposure
        also = ' (%s, which it keeps from running out, %s with it)' % (more[0] if len(more) == 1 else ', '.join(more[:-1]) + ' and ' + more[-1], ('goes' if on else 'comes') if len(more) == 1 else ('go' if on else 'come')) if more else ''
        if abs(f - 1) < .005: return ', which would leave boss DPS where it is%s' % also
        if amount(now * f) == amount(now): return ', which would move boss DPS by %+.1f%%%s' % ((f - 1) * 100, also)
        return (', and boss DPS would be about %s, not %s%s' if on else ', for about %s boss DPS, not %s%s') % (amount(now * f), amount(now), also)
    for r in cond or []:
        s = r.get('share')
        if not isinstance(s, (int, float)) or r.get('off_by_player'): continue
        p = round(s * 100); p = min(p, round(bar * 100) - 1) if s < bar else p   # as the condition's own row words it, but a share just under the bar never reads as the bar
        if r.get('state') == 'on' and bar <= s < HIGH: out.append('%s counts because your build holds it about %d%% of a boss fight; held to %d%% it would not%s' % (nm(r), p, round(HIGH * 100), worth(r, True)))
        elif r.get('state') != 'on' and LOW <= s < bar: out.append('%s is left out at about %d%% of a boss fight; a bar of %d%% would count it%s' % (nm(r), p, round(LOW * 100), worth(r, False)))
    return ('A condition counts in the boss numbers from %d%% of the fight, which is our own choice. ' % round(bar * 100) + '. '.join(t[:1].upper() + t[1:] for t in out) + '.') if out else ''
