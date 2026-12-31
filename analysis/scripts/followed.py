"""followed.py: the advice the player took, so that a later analysis does not send them back.

Weights and measurements both wobble: passives swapped for defence one day can read as a small gain the other way the next. autoplan.py
asks this module what the build holds that an earlier analysis suggested, and keeps a step that would undo it only when it gains a lot
(knobs.BACK), when the character has levelled since, or when the player changed what the plan is for.

  ledger(prev, old_code, new_code) -> [{n, at, dps, ehp, add, drop} (passives) | {.., gem, gone} | {.., slot, item, gone} | {.., slot, words}
        | {.., slot, notable, gone} | {.., slot, rune, gone}], the last 60. What counts is the build code, not a tick: an upgrade of the
        last analysis that the new code has and the old one had not. A tick (was.upgrades[].done) only settles a rare in that slot whose
        lines do not say which upgrade it was. An entry goes once the player has undone it.
  undoes(L, e, m)  -> the names of the entries that a candidate (its plan entry e, autoplan.py's META m) would undo
  why_free(...)    -> why advice may change this time, in words, or '' when nothing about the character has"""
import html, re
import track
words = track.words
has = lambda name, text: bool(name) and re.search(r'(?<![\w\'])' + re.escape(name.lower()) + r'(?![\w\'])', text.lower()) is not None
notable = lambda t: next((m[1].strip() for m in [re.search(r'Allocates ([^{}<\n]+)', html.unescape(t or ''))] if m), '')
def level(code):
    m = re.search(r'<Build [^>]*\blevel="(\d+)"', track.dec(code)) if code else None; return int(m[1]) if m else 0
def raw(code):
    """{slot: the item's text} of the item set in use"""
    x = track.dec(code); it = {m[1]: m[2] for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
    act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); s = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % (act[1] if act else 1), x, re.S); out = {}
    for t in re.findall(r'<Slot [^>]*>', s[1] if s else ''):
        n, i = re.search(r'name="([^"]*)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in it: out[html.unescape(n[1])] = html.unescape(it[i[1]])
    return out
def standing(e, B, R):
    """the entry as far as the build still has it, or None when the player has undone it"""
    if 'add' in e:
        a, d = [i for i in e['add'] if i in B['nodes']], [i for i in e['drop'] if i not in B['nodes']]
        return dict(e, add=a, drop=d) if a else None
    if e.get('gem'): return e if e['gem'] in B['gems'] else None
    it = B['slots'].get(e.get('slot'))
    if e.get('item'): return e if it and it['name'] == e['item'] else None
    if e.get('words'): return e if it and any(words(m) in e['words'] for m in it['mods']) else None
    if e.get('notable'): return e if notable(R.get(e['slot'])) == e['notable'] else None
    if e.get('rune'): return e if has(e['rune'], R.get(e['slot'], '')) else None
def took(u, A, B, RA, RB, at):
    """the entry for one upgrade of the last analysis, or None when the build does not show it was taken"""
    name, slot, nd = str(u.get('upgrade') or ''), str(u.get('slot') or ''), u.get('nodes') or {}
    e = {'n': re.sub(r'\s*\(\d+ points?\)$', '', name)[:120], 'at': at, 'dps': track.pct(u.get('gain_dps')), 'ehp': track.pct(u.get('gain_ehp'))}
    if u.get('cost') in ('Done', 'Keep', 'Skip'): return None
    if nd.get('add') or nd.get('drop'):   # taken when every passive is there, whatever paid for them
        add = [i for i in nd.get('add') or []]; new = [i for i in add if i not in A['nodes']]
        return dict(e, add=new, drop=[i for i in nd.get('drop') or [] if i in A['nodes'] and i not in B['nodes']]) if new and all(i in B['nodes'] for i in add) else None
    parts = re.split(r' in place of ', name, maxsplit=1); gone = parts[1].strip() if len(parts) > 1 else ''
    g = max((g for g in B['gems'] if g not in A['gems'] and has(g, parts[0])), key=len, default=None)
    if g: return dict(e, gem=g, gone=gone if gone in A['gems'] else '')
    m = re.match(r'Anoint your amulet with (.+)$', name)
    if m: return dict(e, slot='Amulet', notable=m[1], gone=notable(RA.get('Amulet'))) if notable(RB.get('Amulet')) == m[1] != notable(RA.get('Amulet')) else None
    for q, it in sorted(B['slots'].items()):
        was = A['slots'].get(q)
        if track.same(was, it) or not (q.lower() == slot.lower() or slot.lower() == 'jewel' and q.startswith('Jewel')): continue
        if it['rarity'] == 'UNIQUE':
            if has(it['name'], name) and not (was and was['name'] == it['name']): return dict(e, slot=q, item=it['name'], gone=was['name'] if was and was['rarity'] == 'UNIQUE' else '')
        elif it['rarity'] == 'RARE' and re.match(r'(gear|cheap)$', str(u.get('cost')), re.I):
            old = {words(x) for x in (was or {}).get('mods') or []}; want = [words(p) for p in re.split(r'\bwith\b|\band\b|[,;:]|\+(?=\d)', name)]; mods = [words(x) for x in it['mods']]
            hit = [w for w in dict.fromkeys(mods) if w not in old and any(p == w or len(p) > 9 and p in w for p in want if len(p) > 5)] or ([w for w in dict.fromkeys(mods) if w not in old] if u.get('done') else [])
            if hit: return dict(e, slot=q, words=hit, **({'cheap': True} if str(u.get('cost')).lower() == 'cheap' else {}))
        if gone and has(parts[0], RB.get(q, '')) and not has(parts[0], RA.get(q, '')): return dict(e, slot=q, rune=parts[0], gone=gone)
    return None
def ledger(prev, old_code, new_code):
    prev = prev or {}; was = prev.get('was') or {}; L = [e for e in prev.get('followed') or [] if isinstance(e, dict) and e.get('n')]
    if not (L or was.get('upgrades')) or not new_code: return []
    B, RB = track.build(new_code), raw(new_code); L = [s for s in (standing(e, B, RB) for e in L) if s]
    if old_code and track.dec(old_code) != track.dec(new_code):
        A, RA = track.build(old_code), raw(old_code)
        new = [e for e in (took(u, A, B, RA, RB, was.get('done_at')) for u in sorted(was.get('upgrades') or [], key=lambda u: u.get('rank') or 99)) if e]
        for e in new:   # advice that took the place of older advice, such as another anoint, replaces it
            if 'add' in e: L = [s for s in (dict(o, drop=[i for i in o['drop'] if i not in e['add']]) if 'add' in o else o for o in L)]
            else: L = [o for o in L if not any(k in e and o.get(k) == e[k] and o.get('slot') == e.get('slot') for k in ('gem', 'item', 'notable', 'rune'))]
        one = {}   # the best and the cheap version of one piece both match the same rare: the one with more of its lines on it is what was taken, the cheap one when they tie
        for e in new:
            if e.get('words') and (e['slot'] not in one or (len(e['words']), bool(e.get('cheap'))) > (len(one[e['slot']]['words']), bool(one[e['slot']].get('cheap')))): one[e['slot']] = e
        new = [e for e in new if not e.get('words') or one[e['slot']] is e]; have = set()
        for e in new:
            k = (e.get('slot'), tuple(e.get('words') or ()) or e.get('item') or e.get('gem') or e.get('notable') or e.get('rune') or tuple(sorted(e.get('add') or ())))
            if k not in have: have.add(k); L.append(e)
    return L[-60:]
def undoes(L, e, m):
    al, de = {int(i) for i in e.get('alloc') or []}, {int(i) for i in e.get('dealloc') or []}; al, de = al - de, de - al   # out and in again is a move (to a weapon set), not a way back
    kind, slot, out = m.get('kind'), m.get('slot'), []; old = m.get('old') or ''; swap = m.get('swap') or e.get('gem_swap') or []
    if isinstance(swap, str): old = old or swap; swap = []
    off = {old, swap[0] if swap else ''} - {''}
    if kind == 'jewel': slot = 'Jewel %s' % (e.get('jewel') or {}).get('node')
    for x in L:
        if 'add' in x:   # giving up what it added, or paying again for most of what it had you drop. A path over one of those with points from levels leaves the advice standing
            b = al & set(x['drop']); hit = bool(de & set(x['add']) or de and b and 2 * len(b) > min(len(al), len(x['drop'])))
        elif x.get('gem'): hit = kind != 'anoint' and x['gem'] in off
        elif x.get('notable'): hit = kind == 'anoint' and (old == x['notable'] or bool(x.get('gone')) and m.get('name') == x['gone'])
        elif x.get('rune'): hit = slot == x['slot'] and (kind == 'rune' and old == x['rune'] or kind == 'unique' or kind == 'gear' and bool(m.get('whole')))   # another item: the rune goes with the old one
        elif x.get('slot') != slot or kind not in ('unique', 'gear', 'jewel'): hit = False
        elif x.get('item'): hit = kind == 'unique' and m.get('name') != x['item'] or kind == 'jewel'
        elif kind == 'unique': hit = not x.get('cheap')   # a cheap piece was a stopgap: a better one is the next step, not a way back
        elif kind == 'jewel': hit = not set(x['words']) <= {words(l) for l in m.get('lines') or []}
        elif m.get('whole') and not x.get('cheap'): hit = True   # another whole item where one was just found on advice, also when it has the same good lines and one more (1 Jan 2027: gloves for +2.8% right after the gloves of the last plan)
        else: ps = m.get('swap_all') or m.get('parts') or []; hit = bool(({words(p['old']) for p in ps} - {words(p['new']) for p in ps}) & set(x['words']))   # a better roll of the same line is no way back
        if hit and x['n'] not in out: out.append(x['n'])
    return out
def spent(L):
    """what is left of the EHP after the advice that was followed: at most 1, as what it gained is no reason to give more up. The limit on what a plan may cost counts on from there
    (1 Jan 2027: each plan could take its 5 or 12% off again, so following one after the other wore a build down)"""
    out = 1.0
    for x in L or []: out *= 1 + min(100, max(-90, float(x.get('ehp') or 0))) / 100
    return min(1.0, out)
def why_free(prev, lv0, lv1, skill, focus, safety):
    """prev: the request's previous; lv0, lv1: the level then and now; skill: (then, now)"""
    if lv0 and lv1 > lv0: return 'You were level %d then and are %d now, so the advice may change with your level.' % (lv0, lv1)
    if skill[0] and skill[1] and skill[0].lower() != skill[1].lower(): return 'The last plan was made for %s and this one is for %s.' % skill
    if prev.get('focus') and prev['focus'] != focus: return 'You changed what this character plays for since.'
    if prev.get('safety') and prev['safety'] != safety: return 'You changed Damage or defence since.'
    return ''
