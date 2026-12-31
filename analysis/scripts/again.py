"""again.py: the last plan's steps, measured again on the build of this run, so each one reads still good, done, or dropped and why.

A new plan alone cannot say what became of the old one: a step that is missing may have been taken, may be worth nothing now, or may only have lost its
place. autoplan.py calls this once its own plan is settled. Nothing here chooses: the plan is the same with or without it.
  keep(W)          -> the steps of the plan just made, as text for detail.made.steps: what each one changes and what it gave by itself (a plan over 80 KB is
                      not kept with the analysis). A gear step keeps the whole item, so it can be worn again when that slot holds something else
  check(prev, W)   -> [{n, rank, state, step, was, now, same, why, rough}] for the steps of the last plan, in its order; moved.py adds why it moved
        state: done (taken, or the build has it now) | good (still gains enough to be a step) | gone (does not, or no longer fits) | unknown (nothing was kept of it)
        step: the new plan has it. was, now: [boss DPS, EHP] in percent, by itself on the build of then and of now. same: both read the same
        rough: the last analysis kept only its rows, so `was` is what the step gave on top of the ones before it
W is what autoplan.py knows (its own names): META, RES, E, BASE, steps, rows, score, measure, G, LV, ST0, pay, pay_set, spec, nname, worn {slot: name},
lines {slot: the lines of what is worn}, body (a slot's item as it stands in the build file: a code also holds what is not worn), gems (names on the main skill),
sockets, every (names of every gem), groups {number: name}, notable (the anoint), xml, skill (then, now) when it changed,
undone (keys that would go back on advice followed since), took (names of the advice taken)."""
import base64, html, json, re, zlib
import moved
SAME, PART = .3, .1   # our own choice: figures this close (points, or a tenth of the gain) are the same reading
def pack(L): return base64.b64encode(zlib.compress(json.dumps(L, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9)).decode()
def unpack(s):
    try: return [x for x in json.loads(zlib.decompress(base64.b64decode(s)).decode('utf-8')) if isinstance(x, dict) and x.get('n')]
    except Exception: return []
fig = lambda r: [round(r.get(k) or 0, 1) for k in ('dps_pct', 'ehp_pct', 'move_d', 'clear_d')]
def words(f):
    """'+4.0% boss DPS and -1.0% EHP'; what a mapping step gives when it is in neither; '' for nothing"""
    t = ['%+.1f%% %s' % (v, n) for v, n in zip(f, ('boss DPS', 'EHP')) if abs(v or 0) >= .1]; more = list(f[2:]) + [0, 0]
    return ' and '.join(t) or ('%+g%% movement speed' % more[0] if abs(more[0]) >= 1 else 'about %d%% %s of a pack' % (abs(more[1]), 'more' if more[1] > 0 else 'less') if abs(more[1]) >= 1 else '')
def same(a, b): return all(abs((x or 0) - (y or 0)) <= max(SAME, PART * abs(x or 0)) for x, y in zip(a[:3], b[:3]))
def whole(lines, pairs):
    """the item a list of line swaps makes, as text; None when a line is not there"""
    t = html.unescape('\n'.join(lines))
    for old, new in pairs:
        if old not in t: return None
        t = t.replace(old, new, 1)
    return '\n'.join(l for l in t.split('\n') if l.strip())
def keep(W):
    out, by = [], {o['key']: o for o in W.rows}
    for k in W.steps:
        m, o, e = W.META[k], by.get(k), {q: v for q, v in W.E[k].items() if q not in ('key', 'points_from')}
        if not o: continue
        if m['kind'] == 'gear' and e.get('replace') and e.get('slot') in W.lines:
            t = whole(W.lines[e['slot']], e['replace']); e = {'slot': e['slot'], 'item': t} if t else e
        x = {'key': k, 'n': o['upgrade'][:120], 'e': e, 'f': fig(W.RES.get(k) or {}), **{q: m[q] for q in ('kind', 'name', 'slot', 'set', 'tier', 'el', 'old', 'with', 'host') if m.get(q)}}
        if e.get('other_gem'): x['host'] = W.groups.get(e['other_gem'].get('group')) or ''
        out.append(x)
    return pack(out)
def last(prev):
    """(the steps of the last plan as rows, {name: what was kept of it})"""
    was, made, plan = prev.get('was') or {}, prev.get('made') or {}, prev.get('plan') or {}
    U = sorted((u for u in was.get('upgrades') or [] if isinstance(u, dict) and u.get('upgrade') and moved.step(u)), key=lambda u: u.get('rank') or 99)
    K = {x['n']: x for x in unpack(made.get('steps') or '')}
    if not K:   # an analysis from before this one: the plan itself when it was small enough to keep, else the passives, whose ids stand in the row
        ent = {e.get('key'): e for e in plan.get('steps') or [] if isinstance(e, dict)}
        for r in plan.get('rows') or []:
            e = ent.get(r.get('key'))
            if e and not e.get('replace'): K[str(r.get('upgrade'))[:120]] = {'key': e['key'], 'n': str(r['upgrade'])[:120], 'e': {q: v for q, v in e.items() if q not in ('key', 'points_from')}, 'kind': 'gem' if e.get('gem_swap') and not e.get('alloc') or e.get('gem_add') else 'passive' if e.get('alloc') else 'unique' if e.get('item') and str(r.get('ladder')) == '+ ' + str(r.get('upgrade')) else '',
                                                                             'name': (e.get('gem_swap') or ['', e.get('gem_add') or ''])[1] or re.sub(r' (in weapon set \d )?\(\d+ points?\)$', '', str(r['upgrade'])), 'old': (e.get('gem_swap') or [''])[0], 'slot': r.get('slot') or ''}
        for u in U:
            nd, n = u.get('nodes') or {}, str(u['upgrade'])[:120]
            if n not in K and nd.get('add'): K[n] = {'key': '', 'n': n, 'kind': 'passive', 'name': re.sub(r' (in weapon set \d )?\(\d+ points?\)$', '', n), 'e': dict({'alloc': nd['add'], 'dealloc': nd.get('drop') or []}, **({'set': nd['set']} if nd.get('set') else {})), **({'set': nd['set']} if nd.get('set') else {})}
    return U, K
def refit(e, W):
    """the passives of a step as they fit the tree of now: (entry, '') or (None, why). An entry with nothing left to take is done"""
    s = e.get('set'); have = W.ST0.core | (W.ST0.ws[int(s)] if s else set()); al = [int(i) for i in e.get('alloc') or [] if int(i) not in have]; de = [int(i) for i in e.get('dealloc') or [] if int(i) in W.spec]
    if e.get('alloc') and not al: return {}, ''
    c = {q: v for q, v in e.items() if q not in ('alloc', 'dealloc', 'points_from')}; cost = lambda d: W.ST0.apply(dict(c, alloc=al, dealloc=d))[0].pool() - W.ST0.pool()
    asc = lambda L: sum(1 for i in L if (W.ST0.t.N.get(i) or {}).get('ascendancyName'))
    if asc(al) > asc(de): return None, 'the ascendancy points it moved are spent another way now'
    while de and not asc(de) and cost(de[:-1]) <= 0: de = de[:-1]   # part of it was taken: less has to pay
    src = {}
    if cost(de) > 0:
        if cost(de) <= W.LV: src = {'points_from': 'levels'}
        else:
            de = W.pay_set({'set': int(s), 'ids': al}) if s else W.pay({'ids': al})
            if de is None or cost(de) > 0: return None, 'nothing cheap enough can pay for its passives any more'
    new, no = W.ST0.apply(dict(c, alloc=al, dealloc=de))
    if no: return None, no[0].lower() + no[1:] if no.startswith('there is') else no
    if W.ST0.cuts(new): return None, 'the way to it no longer hangs together with your tree'
    return dict(c, alloc=al, dealloc=de, **src, **({'paid': True} if de and not set(de) <= set(e.get('dealloc') or []) else {})), ''   # paid: by other passives than then
def fit(x, W):
    """(state, entry, words): 'done' when the build has it, 'try' with the entry to measure, 'no' with what stands in the way"""
    e, kind, name, old, slot = dict(x['e']), x.get('kind') or '', x.get('name') or '', x.get('old') or '', x.get('slot') or x['e'].get('slot') or ''
    if x['n'] in W.took: return 'done', None, 'You took it.'
    if x.get('tier') in ('fix', 'fixc') and (W.BASE['res'].get(x.get('el'), 0) >= 75): return 'done', None, 'Your %s resistance is at its cap now.' % x['el']
    if kind == 'gem':
        if name in W.gems: return 'done', None, 'It is on your main skill now.'
        if W.skill: return 'no', None, 'it was for %s, and this plan is for %s' % W.skill
        if e.get('gem_add') and len(W.gems) - 1 >= W.sockets: return 'no', None, 'your main skill has no socket free any more'
    if e.get('gem_swap') and e['gem_swap'][0] not in W.gems: return 'no', None, '%s, which it was to replace, is not on your main skill any more' % e['gem_swap'][0]
    if kind == 'unique' and W.worn.get(slot) == name: return 'done', None, 'You wear it now.'
    if kind == 'anoint' and W.notable == name: return 'done', None, 'It is on your amulet now.'
    if kind in ('buff', 'skill') and name in W.every: return 'done', None, 'Your build has it now.'
    if e.get('skill_off') and e['skill_off'] not in W.every: return 'no', None, '%s, which it was to replace, is not on your build any more' % e['skill_off']
    if e.get('other_gem'):
        if name in W.every: return 'done', None, 'Your build has it now.'
        g = next((n for n, q in W.groups.items() if q == x.get('host')), None)
        if g is None: return 'no', None, '%s, which it was for, is not on your build any more' % (x.get('host') or 'the skill')
        e['other_gem'] = dict(e['other_gem'], group=g)
    if any(a not in ((W.body(slot) or '') if a.startswith('<Item') and slot else W.xml) for a, _ in e.get('sub') or []): return 'no', None, 'your %s has changed since' % slot.lower() if slot else 'what it changes is not the same any more'
    if e.get('replace'):
        L = [html.unescape(l) for l in W.lines.get(slot) or []]
        if kind == 'anoint' and L:   # an anoint goes on any amulet: over the one it has, or after its last line
            end = next((l for l in reversed(L) if re.search(r'\d', l) and not re.match(r'[A-Z][A-Za-z ]+: ', l)), None); e['replace'] = [['Allocates ' + W.notable, 'Allocates ' + name]] if W.notable else [[end, '%s\nAllocates %s' % (end, name)]] if end else e['replace']
        if any(a not in '\n'.join(L) for a, _ in e['replace']): return 'no', None, 'your %s is another one now' % slot.lower()
    if e.get('jewel') and int(e['jewel']['node']) not in W.spec | {int(i) for i in e.get('alloc') or []}: return 'no', None, 'its jewel socket is not on your tree any more'
    if e.get('alloc') or e.get('dealloc'):
        f, no = refit(e, W)
        if f is None: return 'no', None, no
        if not f and kind == 'passive': return 'done', None, 'Your tree has it now.'
        e = f or {q: v for q, v in e.items() if q not in ('alloc', 'dealloc')}
    return 'try', e, ''
def twin(x, W):
    """the same thing as this run measured it, where the old way in or what paid for it no longer fits. Rares and jewels are never the same"""
    if x.get('kind') in ('gear', 'jewel', '', None): return None
    return next((k for k in W.RES if W.META[k].get('kind') == x['kind'] and W.META[k].get('name') == x.get('name') and W.META[k].get('set') == x.get('set') and (x['kind'] not in ('rune', 'catalyst', 'quality', 'corr') or W.META[k].get('slot') == x.get('slot'))), None)
def clash(x, W, place):
    """which step of the new plan stands where this one would: '' or the words"""
    for k in W.steps:
        m = W.META[k]; n = 'Step %d (%s)' % place[k] if k in place else 'Another step'; gear = ('gear', 'unique')
        if x.get('kind') in gear + ('rune', 'catalyst', 'quality', 'corr') and m['kind'] in gear and m.get('slot') == x.get('slot'): why = 'has that slot now' if x['kind'] in gear else 'puts another item in that slot'
        elif x.get('kind') == 'gem' and m['kind'] == 'gem' and x.get('old') and m.get('old') == x['old']: why = 'takes the place of the same support now'
        elif x.get('kind') == 'anoint' and m['kind'] == 'anoint': why = 'is the anoint now, as an amulet holds one'
        elif x.get('kind') == 'jewel' and (W.E[k].get('jewel') or {}).get('node') == (x['e'].get('jewel') or {}).get('node') is not None: why = 'has that socket now'
        elif x.get('el') and m.get('el') == x['el'] and x.get('tier') in ('fix', 'fixc') and m.get('tier') in ('fix', 'fixc'): why = 'raises that resistance on another piece now'
        else: continue
        r, v = W.RES.get(k) or {}, words(fig(W.RES.get(k) or {})); return '%s %s.%s' % (n, why, ' By itself that one gives %s.' % v if v and not r.get('breaks') else '')
    return ''
def on_top(x, e, W, place):
    """what the step adds after the whole new plan: (its measurement, '') or (None, words)"""
    if e.get('alloc'):
        st = W.ST0
        for k in W.steps:
            if W.META[k]['kind'] in ('passive', 'respec') or W.E[k].get('alloc'): st = st.apply(W.E[k])[0]
        have = st.core | set().union(*st.ws.values()); al = [i for i in e['alloc'] if i not in have]; de = [i for i in e.get('dealloc') or [] if i in have]
        if not al:
            k = next((k for k in W.steps if e['alloc'][-1] in (W.E[k].get('alloc') or []) and k in place), None)
            return None, 'Step %d (%s) takes %s now.' % (*place[k], 'it another way' if W.META[k].get('name') == x.get('name') else 'its passives with it') if k else 'The new plan takes its passives on the way to others.'
        new, no = st.apply(dict(e, alloc=al, dealloc=de)); need = new.pool() - st.pool()
        if no or new.pool() > W.ST0.pool() + W.LV or st.cuts(new): return None, 'The points for it go to other steps of the plan now.'
        e = dict({q: v for q, v in e.items() if q != 'points_from'}, alloc=al, dealloc=de, **({'points_from': 'levels'} if need > 0 else {}))
    try: r = W.measure({'skill_group': W.G, 'steps': [W.E[k] for k in W.steps] + [dict(e, key='old')], 'alone': []}, 'auto_again_top')['steps'][-1]
    except (SystemExit, KeyError, IndexError, TypeError): return None, ''   # it and a step of the plan change the same thing
    return (None, '') if 'error' in r else (r, '')
def short(br): return ' and '.join({'str': 'Strength', 'dex': 'Dexterity', 'int': 'Intelligence', 'spirit': 'Spirit', 'mana': 'Mana'}.get(b, b.replace(' res', ' resistance')) for b in br)
def check(prev, W):
    U, K = last(prev or {}); out, jobs = [], []
    if not U: return []
    place, S1, I1 = {}, {}, {}
    for i, o in enumerate(W.rows, 1):
        I1.setdefault(moved.who(o), o['key'])
        if o['key'] in W.steps: place[o['key']] = (i, re.sub(r'\s*\(\d+ points?\)$', '', o['upgrade'])); S1.setdefault(moved.who(o), o['key'])
    for u in U:
        n = str(u['upgrade'])[:120]; x = K.get(n); r = {'n': n, 'rank': u.get('rank'), 'state': '', 'step': moved.who(u) in S1}; out.append(r)
        if x and x.get('f'): r['was'] = x['f']
        else:
            import track; f = [track.pct(u.get('gain_dps')), track.pct(u.get('gain_ehp'))]
            if any(v is not None for v in f): r['was'] = [v or 0 for v in f]; r['rough'] = True
        if n in W.took: r.update(state='done', why='You took it.'); continue
        if not x:   # nothing was kept of it: the same thing as this run measured it, when that is not a rare (another piece is another figure)
            k = I1.get(moved.who(u)); m = W.RES.get(k) if not moved.who(u).startswith('rare ') else None
            if m: jobs.append((r, {'key': k, 'kind': W.META[k]['kind'], 'name': W.META[k].get('name'), 'e': W.E.get(k) or {}, **{q: W.META[k][q] for q in ('slot', 'set', 'old', 'tier') if W.META[k].get(q)}}, W.E.get(k), m))
            else: r.update(state='good', why='') if r['step'] else r.update(state='unknown', why='The last analysis did not keep what it tried, so it could not be measured again.')
            continue
        st, e, why = fit(x, W)
        if st == 'done': r.update(state='done', why=why); continue
        paid = bool((e or {}).pop('paid', None)); k = twin(x, W) if st == 'no' else None
        if k: e, st = W.E.get(k), 'today'
        if st == 'no': r.update(state='gone', why='It no longer fits: %s.' % why); continue
        jobs.append((r, dict(x, paid=paid), e, W.RES[k] if k else None))
    ask = [(j, {**j[2], 'key': 'old%d' % i}) for i, j in enumerate(jobs) if not j[3] and not j[1].get('with')]
    got = {}
    if ask:
        try: got = {q['key']: q for q in W.measure({'skill_group': W.G, 'steps': [], 'alone': [e for _, e in ask]}, 'auto_again')['alone']}
        except SystemExit:   # one that cannot be paid for stops the round: then each by itself
            for _, e in ask:
                try: got[e['key']] = W.measure({'skill_group': W.G, 'steps': [], 'alone': [e]}, 'auto_again')['alone'][0]
                except SystemExit: pass
    for i, (r, x, e, m) in enumerate(jobs):
        if x.get('with') and not m:   # it opens a resistance another piece covers: measured with those on, as it was then
            cv = [c for c in (fit(K_, W) for w in x['with'] for K_ in K.values() if K_.get('key') == w) if c[0] == 'try']
            try: q = W.measure({'skill_group': W.G, 'steps': [dict(c[1], key='c%d' % n) for n, c in enumerate(cv)] + [dict(e, key='old')], 'alone': []}, 'auto_again')['steps'][-1]
            except SystemExit: q = {'error': ''}
            m = q if 'error' in q else dict(q, dps_pct=(q['sus'] / W.BASE['sus'] - 1) * 100, ehp_pct=(q['ehp'] / W.BASE['ehp'] - 1) * 100, def_pct=None)
        m = m or got.get('old%d' % i) or {'error': ''}
        if 'error' in m:
            k = twin(x, W)
            if not k: r.update(state='gone', why='It no longer fits your build as it was.'); continue
            m, e = W.RES[k], W.E.get(k)
        now, v, br = fig(m), W.score(m), m.get('breaks') or []; free = bool(x.get('set')) and not (e or {}).get('dealloc'); fix = x.get('tier') in ('fix', 'fixc', 'cover')
        r['now'] = now
        if not r.get('rough'): r['same'] = same(r['was'], now)
        if r['step']: r['state'] = 'good'; r['why'] = '' if v >= 1 or free or fix else 'The new plan has this step with something better in it.'; continue
        if x.get('tier') == 'cover': r.update(state='gone', why='It only covered what another step of that plan took away.'); continue
        if br: r.update(state='gone', why='It would leave you short of %s now.' % short(br)); continue
        if v < (.2 if free else 1) and not fix or now[0] <= -5 or now[1] <= -30: r.update(state='gone', why=('What was to pay for it is gone, so other passives have to now. ' if x.get('paid') else '') + ('It costs %s it gives.' % ('about as much as' if v > 0 else 'more than') if min(now[:2]) <= -1 and (v <= 0 or max(now[:2]) >= 1) else 'Less than a step has to give.' if v > 0 else 'Path of Building sees no gain in it any more.')); continue
        r['state'] = 'good'
        if x.get('key') in W.undone: r['why'] = 'It would go back on advice you followed since.'; continue
        r['why'] = clash(x, W, place)
        if r['why']: continue
        q, say = on_top(x, e, W, place)
        if q:
            f = fig(q); t = words(f)
            say = 'After the new plan it would leave you short of %s.' % short(q['breaks']) if q.get('breaks') else 'After the new plan it would still add %s, so it can come next.' % t if W.score(q) >= 1 else 'After the new plan it adds %s, which is too little for a step.' % t if W.score(q) > 0 and t else 'After the new plan Path of Building sees nothing more in it.'
        r['why'] = say
    return [{q: v for q, v in r.items() if v is not None and not (q == 'step' and not v)} for r in out if r['state']]
