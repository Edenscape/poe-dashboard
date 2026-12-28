#!/usr/bin/env python3
"""track.py: the advice's track record. finish.py calls add(old analysis, new analysis, new plan, tree nodes, own.json of owned.py).
Compares the build code the last analysis measured with this one, finds which of its upgrades the player took, and sets what they were
promised to give (their gains multiplied together) beside what boss DPS and EHP really did. Returns analysis.track, the last ten entries:
 {at, from, rules, took: [{n, kind, dps, ehp, own, gave, range}], said: [dps, ehp], got: [dps, ehp], rest: {said, got}, fair, why}
said and got are for everything taken together. A rare the player chose (own) is never the piece the plan measured, so it is judged by itself:
gave is what that very piece does in the gear worn before (owned.py), beside what the row said of a fair one and the range it gave.
rest is everything else taken, with what the rares gave taken out of what the build did. fair says rest can be compared: those upgrades are
all that changed, with the same config and main skill and no other item, gem or passive. Anything else is shown and not counted, and why says
what else moved. Levels and the campaign's free passives are ignored. rules is the version of the app's rules that gave the advice (rulesv.py).
A tick (was.upgrades[].done) settles a rare in that slot whose lines do not say which upgrade it was, as in followed.py."""
import base64, html, json, re, zlib
def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
def pct(v):
    m = re.search(r'([-+\u2212]?)\s*(\d[\d,]*(?:\.\d+)?)\s*%', str(v if v is not None else '')); return None if not m else float(m[2].replace(',', '')) * (-1 if m[1] in ('-', '\u2212') else 1)
def item(t):
    L = [l.strip() for l in html.unescape(t).split('\n') if l.strip()]; r = next((i for i, l in enumerate(L) if l.startswith('Rarity:')), 0)
    mods = sorted(re.sub(r'\{[^}]*\}', '', l) for l in L[r + 1:] if re.search(r'\d', l) and not re.match(r'(Unique ID|UniqueID|Item Level|LevelReq|Implicits|Quality|Sockets|Armour|Evasion|Energy Shield|Prefix|Suffix|Crafted|Catalyst|Selected Variant|Rare Name|Base ID|Radius|Limited to)', l))
    return {'rarity': L[r].split(':')[-1].strip().upper() if L else '', 'name': L[r + 1] if len(L) > r + 1 else '', 'mods': mods, 'raw': '{range:' in t}
def build(code):
    x = dec(code); items = {m[1]: item(m[2]) for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
    act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); s = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % (act[1] if act else 1), x, re.S); slots = {}
    specs = re.findall(r'<Spec [^>]*>.*?</Spec>', x, re.S) or re.findall(r'<Spec [^>]*/?>', x); a = re.search(r'<Tree [^>]*activeSpec="(\d+)"', x); spec = specs[min(len(specs), int(a[1]) if a else 1) - 1] if specs else ''
    for t in re.findall(r'<Slot [^>]*>', s[1] if s else ''):
        n, i = re.search(r'name="([^"]*)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in items and not re.match(r'(Arm|Leg) \d', n[1]): slots[html.unescape(n[1])] = items[i[1]]
    for t in re.findall(r'<Socket [^>]*>', spec):
        n, i = re.search(r'nodeId="(\d+)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in items: slots['Jewel ' + n[1]] = items[i[1]]
    m = re.search(r'\bnodes="([^"]*)"', spec); gems = {}
    for g in re.findall(r'<Gem [^>]*>', x):
        n = re.search(r'nameSpec="([^"]*)"', g); l = re.search(r'\blevel="(\d+)"', g)
        if n and n[1] and 'enabled="false"' not in g: gems.setdefault(html.unescape(n[1]), []).append(l[1] if l else '')
    return {'slots': slots, 'nodes': {int(n) for n in (m[1] if m else '').split(',') if n.strip().isdigit()}, 'gems': {k: sorted(v) for k, v in gems.items()}}
words = lambda t: re.sub(r'\s+', ' ', re.sub(r'[^a-z ]+', ' ', t.lower())).strip()
def like(name, it):   # the rare the player bought carries at least one of the mods the row asked for
    have = [words(m) for m in it['mods']]; want = [words(p) for p in re.split(r'\bwith\b|\band\b|[,;:]|\+(?=\d)', name)]
    return any(w == h or (len(w) > 9 and w in h) for w in want if len(w) > 5 for h in have)
def same(a, b): return a is b or bool(a and b and a['name'] == b['name'] and a['rarity'] == b['rarity'] and (a['mods'] == b['mods'] or a['raw'] != b['raw']))
def match(old, new_code, nodes=None):
    """what of the last analysis the new code has, and what else changed: {ups, at, took, other: [words], slots: every item that is not the same}. None when there is nothing to compare"""
    import followed   # it reads this file too
    was = old.get('was') or {}; od = old.get('detail') or {}; ups = was.get('upgrades') or od.get('upgrades') or []; at = was.get('done_at') or old.get('done_at'); c0 = old.get('code_analysed')
    if old.get('basic') or not (ups and c0 and new_code) or c0 == new_code: return None
    A, B, RA, RB = build(c0), build(new_code), followed.raw(c0), followed.raw(new_code)
    free = {int(k) for k, v in (nodes or {}).items() if str(k).isdigit() and isinstance(v, dict) and v.get('isFreeAllocate')}
    slot = {s for s in set(A['slots']) | set(B['slots']) if not same(A['slots'].get(s), B['slots'].get(s))}
    oil = followed.notable(RA.get('Amulet')) != followed.notable(RB.get('Amulet'))   # the anoint has no number in it, so same() does not see it
    put, cut = B['nodes'] - A['nodes'] - free, A['nodes'] - B['nodes'] - free; gem_in = {g for g in B['gems'] if g not in A['gems']}; gem_out = {g for g in A['gems'] if g not in B['gems']}
    took, other = [], []; n_slot, n_put, n_cut, n_gem = set(slot), set(put), set(cut), set(gem_in)
    for u in sorted(ups, key=lambda u: (not u.get('done'), u.get('rank') or 99)):
        name, s = str(u.get('upgrade') or ''), str(u.get('slot') or ''); kind = at_ = ''; own = False; nd = u.get('nodes') or {}
        if u.get('cost') in ('Done', 'Keep', 'Skip'): continue
        if nd.get('add') or nd.get('drop'):
            want, lose = set(nd.get('add') or []) - A['nodes'], set(nd.get('drop') or [])
            if want and want <= n_put and lose <= cut: kind = 'passive'; n_put -= want; n_cut -= lose
        elif re.match(r'Anoint your amulet with ', name) or ' in place of ' in name and s in n_slot:   # an anoint, or a rune: on the piece worn before it is all that changed there
            e = followed.took(u, A, B, RA, RB, at) or {}
            if e.get('notable') and oil: kind = 'anoint'; oil = False
            elif e.get('rune') and (A['slots'].get(s) or {}).get('name') == (B['slots'].get(s) or {}).get('name'): kind = 'rune'; n_slot.discard(s)
        if not kind and not (nd.get('add') or nd.get('drop')):
            g = [g for g in n_gem if len(g) > 3 and g.lower() in name.lower()]
            if g: kind = 'gem'; n_gem -= set(g); [gem_out.discard(o) for o in list(gem_out) if o.lower() in name.lower()] or (gem_out and gem_out.pop())   # it took the place of one
            else:
                for q in sorted(n_slot):
                    it = B['slots'].get(q)
                    if not it: continue
                    if it['rarity'] == 'UNIQUE' and it['name'].lower() in name.lower(): kind = 'unique'
                    elif it['rarity'] == 'RARE' and (q.lower() == s.lower() or (s.lower() == 'jewel' and q.startswith('Jewel'))) and re.match(r'(gear|cheap)$', str(u.get('cost')), re.I) and (like(name, it) or u.get('done')): kind = 'rare'; own = True; at_ = q
                    if kind: n_slot.discard(q); break
        if kind: took.append({'n': name[:120], 'kind': kind, 'dps': pct(u.get('gain_dps')), 'ehp': pct(u.get('gain_ehp')), 'rank': u.get('rank') or 99, **({'own': True, 'at': at_} if own else {}), **({'range': u['range']} if own and isinstance(u.get('range'), dict) else {})})
    took.sort(key=lambda t: t.pop('rank'))
    if n_slot: other.append('new items in ' + ', '.join(sorted({re.sub(r'^Jewel \d+$', 'a jewel socket', s) for s in n_slot})[:4]))
    if oil: other.append('another anoint')
    if n_put or n_cut: other.append('%d other passive%s changed' % (len(n_put | n_cut), '' if len(n_put | n_cut) == 1 else 's'))
    lv = [g for g in A['gems'] if g in B['gems'] and A['gems'][g] != B['gems'][g]]
    if n_gem or gem_out or lv: other.append('gems changed (%s)' % ', '.join(sorted(n_gem | gem_out | set(lv))[:3]))
    return {'at': at, 'took': took, 'other': other, 'slots': sorted(slot), 'passives': bool(put or cut), 'gems': bool(gem_in or gem_out or lv or n_gem), 'oil': followed.notable(RA.get('Amulet')) != followed.notable(RB.get('Amulet'))}
def times(L):
    v = [x for x in L if x is not None]; r = 1.0
    for x in v: r *= 1 + x / 100
    return round((r - 1) * 100, 1) if v else None
def add(old, new, plan=None, nodes=None, owned=None):
    past = [t for t in old.get('track') or [] if isinstance(t, dict)][-9:]; was = old.get('was') or {}; od = old.get('detail') or {}
    k0, k1 = was.get('kpis') or od.get('kpis') or {}, (new.get('detail') or {}).get('kpis') or {}
    m = match(old, new.get('code_analysed'), nodes) if k0.get('sustainable_dps') and k1.get('sustainable_dps') else None
    if not m or not m['took'] or any(t.get('from') == m['at'] for t in past): return past
    took, other = m['took'], list(m['other'])
    if old.get('config_hash') != new.get('config_hash') or sorted(old.get('buffs_off') or new.get('buffs_off') or []) != sorted(new.get('buffs_off') or []): other.append('the settings changed')
    g0 = (old.get('plan') or {}).get('skill_group') or (old.get('made') or od.get('made') or {}).get('skill')   # a big plan is not kept
    if g0 and (plan or {}).get('skill_group') and str(g0) != str(plan['skill_group']): other.append('a different main skill was measured')
    own = [t for t in took if t.get('own')]; rest = [t for t in took if not t.get('own')]
    for t in own:
        g = (owned or {}).get(t.pop('at')) or {}
        if g.get('dps') is not None or g.get('ehp') is not None: t['gave'] = [g.get('dps'), g.get('ehp')]
        r = t.pop('range', None)   # multiples of the row's own result: as gains, the least and the best of the pieces it was measured with
        try: t['range'] = [[round(((1 + (t[k] or 0) / 100) * float(x) - 1) * 100, 1) for x in r[k]] for k in ('dps', 'ehp')] if r else None
        except (KeyError, TypeError, ValueError): t['range'] = None
        if not t['range']: t.pop('range')
    if any('gave' not in t for t in own): other.append('your own version of a rare could not be measured by itself')
    if any(t['dps'] is None and t['ehp'] is None for t in rest): other.append('one of them was never scored')
    ch = lambda k: round((k1[k] / k0[k] - 1) * 100, 1) if k0.get(k) and k1.get(k) else None
    got = [ch('sustainable_dps'), ch('ehp')]; e = {'at': new.get('done_at'), 'from': m['at'], 'took': took[:12], 'said': [times(t['dps'] for t in took), times(t['ehp'] for t in took)], 'got': got}
    if rest and own and all('gave' in t for t in own):   # what the rares did is known, so the others can still be judged
        g = [times(t['gave'][i] for t in own) or 0 for i in (0, 1)]
        e['rest'] = {'said': [times(t[k] for t in rest) for k in ('dps', 'ehp')], 'got': [None if got[i] is None else round(((1 + got[i] / 100) / max(.01, 1 + g[i] / 100) - 1) * 100, 1) for i in (0, 1)]}
    v = ((old.get('made') or od.get('made') or {}).get('rules') or {}).get('v')
    return past + [dict(e, fair=bool(rest) and not other, **({'why': '; '.join(other)} if other else {}), **({'rules': v} if v else {}))]
