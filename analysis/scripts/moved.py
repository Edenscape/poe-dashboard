"""moved.py: why the plan is not the one of last time. finish.py calls build(old analysis, new analysis, new plan, tree nodes) -> detail.moved.

Advice that changes without a word costs trust. A plan can change for three reasons, and each analysis keeps what is needed to tell them apart
(detail.made): the build (its code, level and settings), the data (Path of Building, what top players use, the odds of mods, prices) and the
app's own rules (rulesv.py). What was the same both times is ruled out. When more than one moved, nothing here can say which of them moved a
step, unless something in the very place that step is about changed, so the words say 'may'. What the old step measures on the build of now settles more
of it (again.py): only the build and Path of Building move a figure, and one that did not move is not the build's doing.
  {at, causes: [{k: build|data|rules, t}], unknown (the last analysis kept no note of its data and rules), took: n,
   new: [{rank, n, why}], back: [{rank, n, why}] (was only an idea, is a step now), out: [{n, why, rank}] (was a step; rank when it is still an idea),
   order: [{rank, n, by}],
   old: [{n, state: done|good|gone|unknown, step, was, now, rough, why, rank}] (every step of the last plan as again.py measured it; rank: where it stands today)}
Only steps of the plan count: ideas beside it come and go by a tenth of a percent."""
import re
import rulesv, track
STEP = re.compile('stacked in plan order')
def step(u): return bool(u.get('step') or STEP.search(str(u.get('evidence') or '')))
def who(u):
    """what a suggestion is about, so that it is known again with other numbers: a rare by its slot, a passive by its name"""
    n, s = str(u.get('upgrade') or ''), str(u.get('slot') or '').lower(); cheap = n.startswith('Cheaper: '); n = re.sub(r'^Cheaper: ', '', n)
    if re.match(r'(gear|cheap)$', str(u.get('cost')), re.I) and (n.lower().startswith(s + ' with ') or re.match(r'Rare [a-z ]+ with ', n)) and s != 'jewel': return 'rare ' + s + (' cheap' if cheap else '')
    n = re.sub(r'\s*\(\d+ points?\)', '', n); n = re.sub(r'^Respec into ', '', n); n = re.sub(r' in place of .*$', '', n) if s != 'passives' else n
    return re.sub(r'\s+', ' ', re.sub(r'[+-]?\d+(?:\.\d+)?%?', '#', n)).strip().lower() + '|' + (s if re.search(r'rune|soul core|idol|catalyst|quality', n, re.I) else '')
def made(an, plan):
    """what this analysis rests on beside the build"""
    d = {'engine': str(an.get('engine') or '')}; d.update({k: v for k, v in ((plan or {}).get('data') or {}).items() if v}); return dict({'rules': dict(rulesv.RULES), 'data': d}, **({'skill': str(plan['skill_group'])} if (plan or {}).get('skill_group') else {}), **({'steps': plan['kept']} if (plan or {}).get('kept') else {}))
def _pob(s): m = re.search(r'Path of Building (?:2 \()?(\w+)', s or ''); return m[1] if m else ''
def _day(v):
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)', str(v or '')); return '%d %s' % (int(m[3]), 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()[int(m[2]) - 1]) if m else ''
_num = lambda t: (re.findall(r'\d+(?:\.\d+)?', str(t)) or [''])[0]
def _and(L): return L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1] if L else ''
def causes(old, new, m, was, now):
    """[{k, t}], and the parts of the build that changed"""
    import followed
    out, b = [], []; lv = [followed.level(x.get('code_analysed')) for x in (old, new)]
    if m:
        s = [re.sub(r'^Jewel \d+$', 'a jewel', x) for x in m['slots']]; s = list(dict.fromkeys(s))
        b += [x if x == 'a jewel' else 'your ' + x.lower() for x in s[:3]] + (['%d more item%s' % (len(s) - 3, '' if len(s) == 4 else 's')] if len(s) > 3 else [])
        if m['oil']: b.append('your anoint')
        if m['passives']: b.append('your passives')
        if m['gems']: b.append('your gems')
    if lv[0] and lv[1] and lv[0] != lv[1]: b.append('your level (%d to %d)' % tuple(lv))
    p0, p1 = old.get('plan') or {}, new.get('plan') or {}; say = []; g0, g1 = p0.get('skill_group') or (was or {}).get('skill'), p1.get('skill_group')   # a plan over 80 KB is not kept, so what is needed of it is in made and in the analysis itself
    if g0 and g1 and str(g0) != str(g1): say.append('the skill it is measured for')
    if (old.get('focus') or p0.get('focus') or p1.get('focus')) != p1.get('focus'): say.append('what you play it for')
    if (old.get('safety') or 'even') != (new.get('safety') or p1.get('safety') or 'even'): say.append('Damage or defence')
    if old.get('budget_used') and new.get('budget_used') and _num(old['budget_used']) != _num(new['budget_used']): say.append('your budget')
    if (old.get('tree_marks') or None) != (new.get('tree_marks') or None) and not (m and m['passives']): say.append('the passives you marked')
    t = ['You changed ' + _and(b + say) + '.'] if b or say else []
    if old.get('config_hash') and new.get('config_hash') and old['config_hash'] != new['config_hash']: t.append('What counts as up in a boss fight is not the same.')   # set by the player, or worked out from the build
    if t: out.append(dict({'k': 'build', 't': ' '.join(t)}, **({'asked': _and(say)} if say else {}), **({} if b or len(t) > 1 or not say else {'only': True})))   # only: the build is the same, the plan was asked for something else
    if was:
        d0, d1, L = was.get('data') or {}, now['data'], []
        pob = _pob(d0.get('engine')) != _pob(d1.get('engine'))
        if pob: L.append('Path of Building was updated')
        if d0.get('top') and d1.get('top') and d0['top'] != d1['top']: L.append('what top players use was read again' + (' (%s)' % _day(d1['top']) if _day(d1['top']) else ''))
        if d0.get('odds') and d1.get('odds') and d0['odds'] != d1['odds']: L.append('the odds of mods were updated')
        if L: t = _and(L); out.append(dict({'k': 'data', 't': t[0].upper() + t[1:] + '.'}, **({'pob': True} if pob else {})))
        r0, r1 = was.get('rules') or {}, now['rules']
        if r0.get('id') and r0['id'] != r1['id']: out.append({'k': 'rules', 't': 'The app\'s own rules for choosing changed%s.' % (' (%s)' % _day(r1['v']) if _day(r1['v']) else '')})
    return out
GEAR = re.compile(r'(Ring|Amulet|Belt|Boots|Gloves|Helmet|Body Armour|Weapon|Charm|Flask)')
WORD = {'build': 'your build', 'data': 'the data', 'rules': 'the app\'s rules'}
def reason(u, C, m, priced, unknown=False):
    """why this one moved, as far as it can be told. unknown: the last analysis kept no note of its data and rules"""
    s, nd, ks = str(u.get('slot') or ''), u.get('nodes') or {}, [c['k'] for c in C]; tree = s == 'Passives' or bool(nd.get('add')); gear = bool(GEAR.match(s)); here = ''
    if m: here = 'your passives changed' if tree and m['passives'] else 'your %s changed' % s.lower() if s in m['slots'] else 'your gems changed' if not tree and not gear and s != 'Jewel' and m['gems'] else ''
    if here: return ('Your build: ' if ks == ['build'] and not unknown else 'Most likely your build: ') + here + '.'
    if unknown: return 'It may be your build, but the last analysis kept no note of its data and rules, so they cannot be ruled out.' if ks else 'Not known: the last analysis kept no note of its data and rules.'
    if len(ks) == 1: return {'build': 'Your build: the rest of it changed, so this is worth something else now.', 'data': 'The data: your build and the rules are the same.', 'rules': 'The app\'s rules: your build and the data are the same.'}[ks[0]]
    if not ks: return 'Prices moved: nothing else changed.' if priced else 'A close call: your build, the data and the rules are the same, so a small difference in measuring decided it.'
    return 'It may be %s or %s: %s changed.' % (', '.join(WORD[k] for k in ks[:-1]), WORD[ks[-1]], 'both' if len(ks) == 2 else 'all three')
def weighed(q, u, C, m, priced, unknown=False):
    """the same, for an old step that was measured again: q is its entry in again.py's list. '' when its own words say it all"""
    if q.get('step') or q['state'] not in ('good', 'gone') or 'now' not in q: return ''
    if q.get('same') is None: return reason(u, C, m, priced, unknown) if q['state'] == 'gone' else ''   # what it gave by itself then is not known
    c = {x['k']: x for x in C}; ks = [k for k in c if k != 'build']; b = c.get('build') or {}; built = bool(b) and not b.get('only'); pob = (c.get('data') or {}).get('pob')
    if not q['same']:
        if pob or unknown: return 'It measures something else now: your build%s changed.' % (' and Path of Building both' if pob and built else ', Path of Building or the app may have' if unknown else '') if built or unknown else 'Path of Building was updated and reads it differently now.'
        return reason(u, [b], m, priced).replace('Most likely your', 'Your') if built else ''
    if q['state'] == 'gone' and b.get('asked'): return 'It measures the same as then: what changed is what you asked the plan for (%s).' % b['asked']
    if built or unknown: return 'It measures the same as then.'
    if b.get('asked'): ks.append('build')
    return 'It measures the same as then' + (', so %s moved it.' % ' or '.join({'data': 'the data', 'rules': 'the app\'s rules', 'build': 'what you asked the plan for'}[k] for k in ks) if ks else ', and so do your build, the data and the rules: a close call.')
def build(old, new, plan=None, nodes=None):
    was = old.get('was') or {}; U0 = was.get('upgrades') or (old.get('detail') or {}).get('upgrades') or []; U1 = (new.get('detail') or {}).get('upgrades') or []
    if old.get('basic') or not U0 or not U1 or not any(map(step, U0)): return None
    new = dict(new, plan=plan or new.get('plan') or {}); m = track.match(old, new.get('code_analysed'), nodes); M0 = old.get('made') or (old.get('detail') or {}).get('made'); now = (new.get('detail') or {}).get('made') or made(new, plan)
    C = causes(old, new, m, M0, now); un = not M0; pr = bool(M0) and (M0.get('data') or {}).get('prices') != now['data'].get('prices')
    I0, I1 = {}, {}
    for L, I in ((U0, I0), (U1, I1)):
        for u in sorted(L, key=lambda u: (not step(u), u.get('rank') or 99)): I.setdefault(who(u), u)
    got = {t['n'] for t in (m or {}).get('took') or []}; took = lambda u: str(u.get('upgrade') or '')[:120] in got
    say = lambda u: reason(u, C, m, pr and str(u.get('cost')) in ('Gear', 'Cheap', 'Gems'), un); nm = lambda u: str(u.get('upgrade') or '')[:120]
    OLD = {q['n']: q for q in (plan or {}).get('again') or []}
    S0, S1 = ([k for k, u in sorted(I.items(), key=lambda t: t[1].get('rank') or 99) if step(u)] for I in (I0, I1))
    o = {'at': was.get('done_at') or old.get('done_at'), 'causes': C, 'took': len(got), 'new': [], 'back': [], 'out': [], 'order': []}
    if un: o['unknown'] = True
    for k in S1:
        u = I1[k]
        if k not in I0: o['new'].append({'rank': u['rank'], 'n': nm(u), 'why': say(u)})
        elif not step(I0[k]): o['back'].append({'rank': u['rank'], 'n': nm(u), 'why': say(u)})
    for k in S0:
        u, v = I0[k], I1.get(k)
        if took(u) or v and step(v): continue
        q = OLD.get(nm(u)); why = ' '.join(filter(None, [q.get('why'), weighed(q, u, C, m, pr, un)])) if q and q['state'] != 'unknown' else say(u)
        if v and v.get('unsure'): why = 'It is marked Unsure now. ' + why
        elif v and v.get('clash'): why = 'Path of Building and top players disagree on it now. ' + why
        o['out'].append({'n': nm(u), 'why': why, **({'rank': v['rank']} if v else {})})
    A, B = [k for k in S0 if k in S1], [k for k in S1 if k in S0]
    for k in B:
        by = A.index(k) - B.index(k)
        if abs(by) >= 2: o['order'].append({'rank': I1[k]['rank'], 'n': nm(I1[k]), 'by': by})   # two places or more among the steps both plans have; a swap of neighbours is measuring noise
    for k in S0:
        q, v = OLD.get(nm(I0[k])), I1.get(k)
        if not q: continue
        gone = next((x for x in o['out'] if x['n'] == nm(I0[k])), None); st = bool(v and step(v)); at = v.get('rank') if v else None
        o.setdefault('old', []).append({**{f: q[f] for f in ('n', 'state', 'rough') if q.get(f)}, **{f: q[f][:2] for f in ('was', 'now') if q.get(f)}, 'why': gone['why'] if gone else ' '.join(filter(None, [q.get('why'), weighed(q, I0[k], C, m, pr, un) if not st else ''])), **({'step': True} if st else {}), **({'rank': at} if at and q['state'] != 'done' else {})})
    return o
